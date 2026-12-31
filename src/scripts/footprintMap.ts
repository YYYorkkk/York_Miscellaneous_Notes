import * as echarts from "echarts";
import type { FootprintCity } from "../data/footprints";
import { cityMatchesFeature } from "../utils/footprintRegions";
import { createVisitScale } from "./visitYears";
import {
  visitLabel,
  visitsOf,
  visitsThrough,
  type VisitMode,
} from "../utils/visits";

export type CityPostPreview = {
  title: string;
  date?: string;
};

export type CityInfo = FootprintCity & {
  postCount: number;
  recentPosts?: CityPostPreview[];
};

let chinaGeoPromise: Promise<unknown> | null = null;

function loadChinaGeo() {
  if (!chinaGeoPromise) {
    chinaGeoPromise = fetch("/geo/china-cities.json").then(res => {
      if (!res.ok) throw new Error("Failed to load GeoJSON");
      return res.json();
    });
  }
  return chinaGeoPromise;
}

function getThemeColors() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  return {
    areaColor: isDark ? "#262e42" : "#f4f4f5",
    borderColor: isDark ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.18)",
    hoverArea: isDark ? "#343f60" : "#e4e4e7",
    text: isDark ? "#eaedf3" : "#282728",
    tooltipBg: isDark ? "#1a2030" : "#ffffff",
    tooltipBorder: isDark ? "#343f60" : "#e2e8f0",
  };
}

function renderHistory(city?: CityInfo, cutoff?: number) {
  const panel = document.getElementById("visit-history")!;
  panel.hidden = !city;
  if (!city) return;
  const visits = visitsOf(city);
  document.getElementById("history-title")!.textContent =
    `${city.name} · 到访历史${cutoff ? `（截至 ${cutoff} 年）` : ""}`;
  document.getElementById("history-summary")!.textContent = [
    visitLabel(city),
    city.note,
  ]
    .filter(Boolean)
    .join(" · ");
  const list = document.getElementById("history-list")!;
  list.replaceChildren();
  visits.forEach((visit, i) => {
    const item = document.createElement("li");
    const year = document.createElement("strong");
    year.textContent = `${visit.year} 年`;
    const index = document.createElement("span");
    index.textContent = i === 0 ? "初访" : `第 ${i + 1} 次`;
    item.append(year, index, visit.note ?? "");
    list.append(item);
  });
  list.scrollTop = 0;
  panel.scrollIntoView({ block: "nearest" });
}

function setupTimeline(cities: CityInfo[], change: (year?: number) => void) {
  const years = [
    ...new Set(cities.flatMap(c => visitsOf(c).map(v => v.year))),
  ].sort((a, b) => a - b);
  const slider = document.querySelector<HTMLInputElement>("#visit-slider")!;
  const play = document.getElementById("visit-play")!;
  const progress = document.getElementById("visit-progress")!;
  const all = document.querySelector<HTMLButtonElement>("#visit-all")!;
  let timer: number | undefined;
  let index = -1;
  function pause() {
    window.clearInterval(timer);
    timer = undefined;
    play.textContent = "播放";
  }
  function show(next: number) {
    index = next;
    const year = years[index];
    slider.value = String(index < 0 ? years.length - 1 : index);
    all.disabled = index < 0;
    const label = year ? `截至 ${year} 年` : "全部年份";
    slider.setAttribute("aria-valuetext", label);
    progress.textContent = `${year ? label : "全部"} · ${visitsThrough(cities, year).length} 城`;
    change(year);
    if (index === years.length - 1) pause();
  }
  function reset() {
    pause();
    if (index >= 0) show(-1);
  }
  if (years.length >= 2) {
    document.getElementById("visit-timeline")!.hidden = false;
    slider.max = String(years.length - 1);
    slider.addEventListener("input", () => {
      pause();
      show(Number(slider.value));
    });
    play.addEventListener("click", () => {
      if (timer !== undefined) return pause();
      if (index < 0 || index === years.length - 1) show(0);
      play.textContent = "暂停";
      timer = window.setInterval(() => show(index + 1), 1200);
    });
    all.addEventListener("click", reset);
    show(-1);
  } else {
    change();
  }
  return { pause, reset };
}

export async function initFootprintMap() {
  const container = document.getElementById("china-footprint-map");
  const loadingEl = document.getElementById("map-loading");
  if (!container) return;

  const cities: CityInfo[] = JSON.parse(container.dataset.cities ?? "[]");

  try {
    const geoJson = (await loadChinaGeo()) as {
      features: Array<{
        properties: {
          name: string;
          adcode?: number | string;
          center?: [number, number];
        };
      }>;
    };
    if (!container.isConnected || echarts.getInstanceByDom(container)) return;
    if (loadingEl) loadingEl.style.display = "none";

    if (!echarts.getMap("china-cities")) {
      echarts.registerMap("china-cities", geoJson as never);
    }

    const regionToCity = new Map<string, CityInfo>();
    for (const f of geoJson.features) {
      const fName = f.properties.name;
      const adcode = String(f.properties.adcode ?? "");
      const city = cities.find(c => cityMatchesFeature(c, fName, adcode));
      if (city) {
        regionToCity.set(fName, city);
        city.coords ??= f.properties.center;
      }
    }

    const chart = echarts.init(container);
    let mode: VisitMode = "latest";
    let cutoff: number | undefined;
    let visible = new Map<string, CityInfo>();
    const redraw = () => {
      const scale = createVisitScale(cities, mode);
      scale.renderLegend(
        document.getElementById("visit-legend"),
        cutoff === undefined
      );
      visible = new Map(visitsThrough(cities, cutoff).map(c => [c.name, c]));
      const regions = Array.from(regionToCity).flatMap(([name, city]) => {
        const current = visible.get(city.name);
        return current ? [scale.region(name, current)] : [];
      });
      chart.setOption({ geo: { regions } });
    };
    const lookup = (name: string) =>
      visible.get(regionToCity.get(name)?.name ?? "");
    const renderChart = (initial = false) => {
      const colors = getThemeColors();

      chart.setOption({
        backgroundColor: "transparent",
        tooltip: {
          trigger: "item",
          backgroundColor: colors.tooltipBg,
          borderColor: colors.tooltipBorder,
          textStyle: { color: colors.text, fontSize: 12 },
          extraCssText: "max-width: 260px; white-space: normal;",
          confine: true,
        },
        geo: {
          map: "china-cities",
          tooltip: {
            formatter: (params: { name: string }) => {
              const matched = lookup(params.name);
              if (!matched) return echarts.format.encodeHTML(params.name);
              const escape = echarts.format.encodeHTML;
              const articles =
                matched.recentPosts
                  ?.map(p => `<div>· ${escape(p.title)} ${p.date ?? ""}</div>`)
                  .join("") ?? "";
              return `<strong>${escape(matched.name)}</strong>
              <div>${visitLabel(matched)}</div>
              ${matched.note ? `<div>${escape(matched.note)}</div>` : ""}
              ${articles}
              <div style="opacity:.7;margin-top:4px">点击查看到访历史</div>`;
            },
          },
          selectedMode: false,
          roam: true,
          ...(initial ? { zoom: 1.2, center: [104.5, 35.5] } : {}),
          scaleLimit: { min: 1, max: 12 },
          itemStyle: {
            areaColor: colors.areaColor,
            borderColor: colors.borderColor,
            borderWidth: 0.5,
          },
          emphasis: {
            label: { show: false },
            itemStyle: { areaColor: colors.hoverArea },
          },
        },
        series: [],
      });
    };

    renderChart(true);
    const modes = document.querySelectorAll<HTMLButtonElement>(
      ".visit-modes button"
    );
    const china = document.getElementById("china-view")!;
    const world = document.getElementById("world-view")!;
    const hint = document.getElementById("map-hint")!;
    const status = document.getElementById("globe-status")!;
    const lifetime = new AbortController();
    let globe:
      | Awaited<ReturnType<typeof import("./worldGlobe").createWorldGlobe>>
      | undefined;
    let loadingGlobe = false;
    let inWorld = false;
    let selected = "ALL";

    const filterByCity = (targetCity: string) => {
      selected = targetCity;
      const titleEl = document.getElementById("selected-city-title");
      const noteEl = document.getElementById("selected-city-note");
      const emptyEl = document.getElementById("empty-city-msg");
      const items = document.querySelectorAll<HTMLElement>(
        ".footprint-post-item"
      );
      const btns = document.querySelectorAll<HTMLElement>(".city-btn");
      const selectEl = document.getElementById(
        "city-select"
      ) as HTMLSelectElement | null;

      btns.forEach(btn => {
        const isMatch = btn.dataset.city === targetCity;
        btn.classList.toggle("border-accent", isMatch);
        btn.classList.toggle("text-accent", isMatch);
        btn.classList.toggle("border-border/80", !isMatch);
      });

      if (selectEl) {
        const hasOption = Array.from(selectEl.options).some(
          o => o.value === targetCity
        );
        selectEl.value = hasOption ? targetCity : "";
        selectEl.classList.toggle("border-accent", hasOption);
        selectEl.classList.toggle("text-accent", hasOption);
      }

      let visibleCount = 0;
      items.forEach(item => {
        const show =
          targetCity === "ALL" || item.dataset.location === targetCity;
        item.style.display = show ? "block" : "none";
        if (show) visibleCount++;
      });

      if (emptyEl) emptyEl.classList.toggle("hidden", visibleCount > 0);

      if (titleEl && noteEl) {
        if (targetCity === "ALL") {
          titleEl.textContent = "全部足迹记录";
          noteEl.textContent = `共 ${visibleCount} 篇带有地点标记的文章`;
        } else {
          const cityInfo = cities.find(c => c.name === targetCity);
          titleEl.textContent = `${targetCity} · 创作记录`;
          noteEl.textContent = `${visibleCount} 篇文章`;
          if (!inWorld && cityInfo?.coords) {
            chart.setOption({ geo: { center: cityInfo.coords, zoom: 4 } });
          }
        }
      }
      const city = inWorld
        ? cities.find(c => c.name === targetCity)
        : visible.get(targetCity);
      if (inWorld) globe?.focus(city);
      else if (targetCity === "ALL") {
        chart.setOption({ geo: { center: [104.5, 35.5], zoom: 1.2 } });
      }
      renderHistory(city, inWorld ? undefined : cutoff);
    };

    const timeline = setupTimeline(cities, year => {
      cutoff = year;
      redraw();
      if (!document.getElementById("visit-history")!.hidden)
        filterByCity("ALL");
    });
    const selectCity = (name: string) => {
      timeline.pause();
      if (!inWorld && name !== "ALL" && !visible.has(name)) timeline.reset();
      filterByCity(name);
    };

    async function showGlobe() {
      if (globe) return globe.refresh();
      if (loadingGlobe) return;
      loadingGlobe = true;
      status.hidden = false;
      status.textContent = "正在加载世界地图…";
      try {
        const { createWorldGlobe } = await import("./worldGlobe");
        globe = await createWorldGlobe(
          world,
          cities,
          selectCity,
          lifetime.signal
        );
        if (inWorld && selected !== "ALL")
          globe.focus(cities.find(c => c.name === selected));
        status.hidden = true;
      } catch {
        status.textContent = "加载失败，请再点一次「世界地图」重试。";
      } finally {
        loadingGlobe = false;
      }
    }

    modes.forEach(btn =>
      btn.addEventListener("click", () => {
        const next = btn.dataset.mode as VisitMode | "world";
        modes.forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
        if (inWorld !== (next === "world")) {
          timeline.pause();
          inWorld = next === "world";
          china.hidden = inWorld;
          world.hidden = !inWorld;
          hint.textContent = inWorld
            ? "拖动旋转 · 滚轮缩放 · 点击标记查看历史"
            : "点击已踏足的城市查看到访历史";
          if (inWorld) {
            selectCity("ALL");
          } else {
            chart.resize();
            if (selected !== "ALL") selectCity(selected);
          }
        }
        if (next === "world") {
          void showGlobe();
        } else {
          mode = next;
          redraw();
        }
      })
    );

    chart.on("click", (params: { name: string }) => {
      const matched = lookup(params.name);
      if (matched) selectCity(matched.name);
    });
    document.querySelectorAll<HTMLElement>(".city-btn").forEach(btn => {
      btn.addEventListener("click", () =>
        selectCity(btn.dataset.city ?? "ALL")
      );
    });
    const selectEl = document.querySelector<HTMLSelectElement>("#city-select");
    selectEl?.addEventListener("change", () =>
      selectCity(selectEl.value || "ALL")
    );
    document
      .getElementById("history-close")!
      .addEventListener("click", () => selectCity("ALL"));

    const observer = new MutationObserver(() => renderChart());
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const resize = () => {
      if (!inWorld) chart.resize();
    };
    window.addEventListener("resize", resize);
    document.addEventListener(
      "astro:before-swap",
      () => {
        lifetime.abort();
        timeline.pause();
        observer.disconnect();
        window.removeEventListener("resize", resize);
        chart.dispose();
      },
      { once: true }
    );
  } catch {
    if (loadingEl) loadingEl.textContent = "地图数据加载失败，请稍后刷新重试。";
  }
}
