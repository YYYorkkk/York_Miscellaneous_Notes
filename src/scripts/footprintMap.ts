import * as echarts from "echarts";

export type CityInfo = {
  name: string;
  matchNames?: string[];
  adcodePrefix?: string;
  coords?: [number, number];
  note?: string;
  postCount: number;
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
  const isDark =
    document.documentElement.getAttribute("data-theme") === "dark";
  return {
    areaColor: isDark ? "#262e42" : "#f4f4f5",
    borderColor: isDark ? "rgba(255,255,255,0.16)" : "rgba(15,23,42,0.18)",
    hoverArea: isDark ? "#343f60" : "#e4e4e7",
    visitedArea: isDark ? "#2563eb" : "#93c5fd",
    accent: isDark ? "#3b82f6" : "#006cac",
    text: isDark ? "#eaedf3" : "#282728",
    tooltipBg: isDark ? "#1a2030" : "#ffffff",
    tooltipBorder: isDark ? "#343f60" : "#e2e8f0",
  };
}

export async function initFootprintMap() {
  const container = document.getElementById("china-footprint-map");
  const loadingEl = document.getElementById("map-loading");
  if (!container) return;

  const cities: CityInfo[] =
    (window as unknown as { __FOOTPRINT_CITIES__?: CityInfo[] })
      .__FOOTPRINT_CITIES__ ?? [];

  const existing = echarts.getInstanceByDom(container);
  if (existing) existing.dispose();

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
    if (loadingEl) loadingEl.style.display = "none";

    if (!echarts.getMap("china-cities")) {
      echarts.registerMap("china-cities", geoJson as never);
    }

    const regionToCity = new Map<string, CityInfo>();
    for (const f of geoJson.features) {
      const fName = f.properties.name;
      const adcode = String(f.properties.adcode ?? "");
      for (const city of cities) {
        if (
          city.matchNames?.includes(fName) ||
          (city.adcodePrefix && adcode.startsWith(city.adcodePrefix))
        ) {
          regionToCity.set(fName, city);
          if (!city.coords && f.properties.center) {
            city.coords = f.properties.center;
          }
        }
      }
    }

    const chart = echarts.init(container);
    const renderChart = () => {
      const colors = getThemeColors();
      const regions = Array.from(regionToCity.entries()).map(
        ([regionName, city]) => ({
          name: regionName,
          itemStyle: {
            areaColor: city.postCount > 0 ? colors.accent : colors.visitedArea,
            borderColor: colors.accent,
            borderWidth: 0.8,
          },
        })
      );

      const scatterData = cities
        .filter(c => Array.isArray(c.coords))
        .map(c => ({
          name: c.name,
          value: [...(c.coords as [number, number]), c.postCount],
          note: c.note ?? "",
          postCount: c.postCount,
          itemStyle: { color: c.postCount > 0 ? colors.accent : "#64748b" },
          label: {
            show: c.postCount > 0,
          },
        }));

      chart.setOption({
        backgroundColor: "transparent",
        tooltip: {
          trigger: "item",
          backgroundColor: colors.tooltipBg,
          borderColor: colors.tooltipBorder,
          textStyle: { color: colors.text, fontSize: 12 },
          formatter: (params: {
            name: string;
            seriesType?: string;
            data?: { postCount?: number; note?: string };
          }) => {
            if (params.seriesType === "scatter") {
              const count = params.data?.postCount ?? 0;
              const note = params.data?.note ? `<br/>${params.data.note}` : "";
              return `<strong>${params.name}</strong>${note}<br/>记录文章：${count} 篇`;
            }
            const matched = regionToCity.get(params.name);
            if (matched) {
              return `<strong>${matched.name}</strong>（${params.name}）<br/>记录文章：${matched.postCount} 篇`;
            }
            return params.name;
          },
        },
        geo: {
          map: "china-cities",
          roam: true,
          zoom: 1.2,
          center: [104.5, 35.5],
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
          regions,
        },
        series: [
          {
            name: "足迹城市",
            type: "scatter",
            coordinateSystem: "geo",
            data: scatterData,
            symbolSize: (val: number[]) => (val[2] > 0 ? 7 : 4),
            label: {
              formatter: "{b}",
              position: "right",
              color: colors.text,
              fontSize: 11,
            },
            emphasis: {
              label: {
                show: true,
              },
            },
          },
        ],
      });
    };

    renderChart();

    const filterByCity = (targetCity: string) => {
      const titleEl = document.getElementById("selected-city-title");
      const noteEl = document.getElementById("selected-city-note");
      const emptyEl = document.getElementById("empty-city-msg");
      const items = document.querySelectorAll<HTMLElement>(".footprint-post-item");
      const btns = document.querySelectorAll<HTMLElement>(".city-btn");

      btns.forEach(btn => {
        const isMatch = btn.dataset.city === targetCity;
        btn.classList.toggle("border-accent", isMatch);
        btn.classList.toggle("text-accent", isMatch);
        btn.classList.toggle("border-border/80", !isMatch);
      });

      let visibleCount = 0;
      items.forEach(item => {
        const show = targetCity === "ALL" || item.dataset.location === targetCity;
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
          noteEl.textContent = cityInfo?.note
            ? `${cityInfo.note} · ${visibleCount} 篇文章`
            : `${visibleCount} 篇文章`;
          if (cityInfo) {
            chart.setOption({ geo: { center: cityInfo.coords, zoom: 4 } });
          }
        }
      }
    };

    chart.on("click", (params: { name: string; seriesType?: string }) => {
      if (params.seriesType === "scatter") {
        filterByCity(params.name);
        return;
      }
      const matched = regionToCity.get(params.name);
      if (matched) filterByCity(matched.name);
    });

    document.querySelectorAll<HTMLElement>(".city-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.city ?? "ALL";
        filterByCity(target);
        if (target === "ALL") {
          chart.setOption({ geo: { center: [104.5, 35.5], zoom: 1.2 } });
        }
      });
    });

    const observer = new MutationObserver(() => renderChart());
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    window.addEventListener("resize", () => chart.resize());
  } catch {
    if (loadingEl) loadingEl.textContent = "地图数据加载失败，请稍后刷新重试。";
  }
}
