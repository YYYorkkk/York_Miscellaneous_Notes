import * as echarts from "echarts";
import type { FootprintCity, Visit } from "../data/footprints";
import { cityMatchesFeature } from "../utils/footprintRegions";
import { createVisitScale } from "../scripts/visitYears";
import { visitLabel, visitsOf } from "../utils/visits";

type GeoFeature = {
  properties: {
    name: string;
    adcode?: number | string;
    center?: [number, number];
  };
};

type GeoJson = { features: GeoFeature[] };

const container = document.getElementById("admin-map");
const statusEl = document.getElementById("map-status");
const listEl = document.getElementById("admin-visited-list");
const countEl = document.getElementById("visited-count");

let chart: echarts.ECharts | null = null;
let geoFeatures: GeoFeature[] = [];
let cities: FootprintCity[] = [];
let geoReady = false;
let saving = false;
const dialog = document.querySelector<HTMLDialogElement>("#visit-dialog")!;
const form = document.querySelector<HTMLFormElement>("#visit-form")!;
const rows = document.getElementById("visit-rows")!;
const formError = document.getElementById("visit-error")!;
let editingCity: FootprintCity | undefined;

function setStatus(type: string, text: string) {
  if (!statusEl) return;
  statusEl.className = "status" + (type ? " " + type : "");
  statusEl.textContent = text;
}

function findMatchedCity(feature: GeoFeature): FootprintCity | undefined {
  const name = feature.properties.name;
  const adcode = String(feature.properties.adcode ?? "");
  return cities.find(city => cityMatchesFeature(city, name, adcode));
}

function escapeHtml(value: string): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function addVisitRow(visit?: Visit) {
  const row = document.createElement("div");
  row.className = "visit-row";
  const select = document.createElement("select");
  select.setAttribute("aria-label", "到访年份");
  select.required = true;
  select.add(new Option("选择年份", ""));
  for (let year = new Date().getFullYear(); year >= 1900; year--) {
    select.add(new Option(`${year} 年`, String(year)));
  }
  select.value = String(visit?.year ?? "");
  const note = document.createElement("input");
  note.type = "text";
  note.placeholder = "此次到访的备注（选填）";
  note.setAttribute("aria-label", "到访备注");
  note.value = visit?.note ?? "";
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "visited-remove";
  remove.textContent = "删除";
  remove.addEventListener("click", () => row.remove());
  row.append(select, note, remove);
  rows.append(row);
  return select;
}

function editVisits(city: FootprintCity) {
  if (saving) return;
  editingCity = city;
  document.getElementById("visit-title")!.textContent =
    `${city.name} · 到访历史`;
  formError.textContent = "";
  rows.replaceChildren();
  const history = visitsOf(city);
  for (const visit of history) addVisitRow(visit);
  if (!history.length) addVisitRow();
  dialog.showModal();
}

document
  .getElementById("visit-add")!
  .addEventListener("click", () => addVisitRow().focus());
document
  .getElementById("visit-cancel")!
  .addEventListener("click", () => dialog.close());
dialog.addEventListener("cancel", event => {
  if (saving) event.preventDefault();
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const city = editingCity;
  if (saving || !city) return;
  const visits = Array.from(rows.querySelectorAll(".visit-row"), row => ({
    year: Number(row.querySelector("select")!.value),
    note: row.querySelector("input")!.value.trim(),
  }));
  saving = true;
  form.inert = true;
  formError.textContent = "正在保存…";
  try {
    const res = await fetch("/__admin/footprints/visits", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: city.name, visits }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "保存失败");
    city.visits = data.visits;
    delete city.visitYear;
    dialog.close();
    renderList();
    updateMap();
    setStatus("ok", `已保存 · ${city.name} · ${visitLabel(city)}`);
  } catch (error) {
    formError.textContent = error instanceof Error ? error.message : "保存失败";
  } finally {
    form.inert = false;
    saving = false;
  }
});

function renderList() {
  if (!listEl) return;
  listEl.innerHTML = "";
  if (countEl) countEl.textContent = `（${cities.length} 座）`;
  if (cities.length === 0) {
    const empty = document.createElement("div");
    empty.className = "visited-item";
    empty.textContent = "暂无已踏足城市，点击地图添加。";
    listEl.appendChild(empty);
    return;
  }
  for (const city of cities) {
    const row = document.createElement("div");
    row.className = "visited-item";

    const info = document.createElement("span");
    const strong = document.createElement("strong");
    strong.textContent = city.name;
    info.appendChild(strong);
    if (city.note) {
      const small = document.createElement("small");
      small.textContent = ` · ${city.note}`;
      info.appendChild(small);
    }

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "visit-edit";
    const visits = visitsOf(city);
    edit.textContent = visits.length
      ? `到访历史 · ${visits.length} 次`
      : "到访历史 ＋";
    edit.title = visitLabel(city);
    edit.setAttribute("aria-label", `${city.name}到访历史`);
    edit.addEventListener("click", () => editVisits(city));
    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "visited-remove";
    removeBtn.textContent = "移除";
    removeBtn.addEventListener("click", async () => {
      if (saving || !confirm(`确定移除${city.name}及其全部到访历史吗？`))
        return;
      saving = true;
      removeBtn.disabled = true;
      try {
        const res = await fetch("/__admin/footprints/remove", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: city.name }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "移除失败");
        cities = data.cities || [];
        renderList();
        updateMap();
        setStatus("ok", `已移除：${city.name}`);
      } catch (error) {
        removeBtn.disabled = false;
        setStatus(
          "err",
          "✗ " + (error instanceof Error ? error.message : "移除失败")
        );
      } finally {
        saving = false;
      }
    });

    row.append(info, edit, removeBtn);
    listEl.appendChild(row);
  }
}

function buildOption() {
  const scale = createVisitScale(cities);
  scale.renderLegend(document.getElementById("admin-visit-legend"));
  const regions = [];
  const visited = new Set<string>();
  for (const feature of geoFeatures) {
    const city = findMatchedCity(feature);
    if (city) {
      const name = feature.properties.name;
      if (visited.has(name)) continue;
      visited.add(name);
      regions.push(scale.region(name, city));
    }
  }

  return {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "item",
      backgroundColor: "#ffffff",
      borderColor: "#e2e8f0",
      textStyle: { color: "#282728", fontSize: 12 },
      confine: true,
    },
    geo: {
      map: "china-cities",
      tooltip: {
        formatter: (params: { name: string }) => {
          const feature = geoFeatures.find(
            f => f.properties.name === params.name
          );
          if (!feature) return params.name;
          const matched = findMatchedCity(feature);
          if (matched) {
            return `<strong>${escapeHtml(matched.name)}</strong>${matched.note ? ` · ${escapeHtml(matched.note)}` : ""}<div style="margin-top:4px;font-size:11px;opacity:0.7">${visitLabel(matched)} · 点击编辑历史</div>`;
          }
          return `${escapeHtml(params.name)}<div style="margin-top:4px;font-size:11px;opacity:0.7">点击标记为已踏足</div>`;
        },
      },
      selectedMode: false,
      roam: true,
      zoom: 1.2,
      center: [104.5, 35.5],
      scaleLimit: { min: 1, max: 12 },
      itemStyle: {
        areaColor: "#f4f4f5",
        borderColor: "rgba(15,23,42,0.18)",
        borderWidth: 0.5,
      },
      emphasis: {
        label: { show: false },
        itemStyle: { areaColor: "#e4e4e7" },
      },
      regions,
    },
    series: [],
  };
}

function updateMap() {
  if (!chart) return;
  chart.setOption({ geo: { regions: buildOption().geo.regions } });
}

function ensureChart() {
  if (chart || !container || !geoReady) return;
  chart = echarts.init(container);
  chart.setOption(buildOption(), true);

  chart.on("click", (params: { name: string }) => {
    void handleMapClick(params.name);
  });
}

async function handleMapClick(regionName: string) {
  if (saving || !regionName) return;
  const feature = geoFeatures.find(f => f.properties.name === regionName);
  if (!feature) return;
  const existing = findMatchedCity(feature);
  if (existing) {
    setStatus("ok", `${existing.name} · ${visitLabel(existing)}`);
    editVisits(existing);
    return;
  }

  const adcode = String(feature.properties.adcode ?? "");
  saving = true;
  setStatus("", "正在保存…");
  try {
    const res = await fetch("/__admin/footprints/add", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: feature.properties.name,
        adcode,
        center: feature.properties.center,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "保存失败");
    cities = data.cities || [];
    renderList();
    updateMap();
    const added = cities.find(city => city.name === data.city);
    saving = false;
    if (added) editVisits(added);
    setStatus(
      "ok",
      data.added
        ? `✓ 已添加：${data.city}（已保存到 footprints.ts）`
        : `已踏足：${data.city}`
    );
  } catch (error) {
    setStatus(
      "err",
      "✗ " + (error instanceof Error ? error.message : "保存失败")
    );
  } finally {
    saving = false;
  }
}

async function init() {
  try {
    const [geoRes, cityRes] = await Promise.all([
      fetch("/geo/china-cities.json"),
      fetch("/__admin/footprints"),
    ]);
    if (!geoRes.ok) throw new Error("地图数据加载失败");
    const geoJson = (await geoRes.json()) as GeoJson;
    const cityData = await cityRes.json();
    if (!cityRes.ok) throw new Error(cityData.error || "读取足迹失败");

    geoFeatures = geoJson.features || [];
    cities = Array.isArray(cityData.cities) ? cityData.cities : [];

    if (!echarts.getMap("china-cities")) {
      echarts.registerMap("china-cities", geoJson as never);
    }
    geoReady = true;
    renderList();

    const mapPanel = document.getElementById("panel-map");
    if (mapPanel && !mapPanel.classList.contains("hidden")) {
      ensureChart();
    }
  } catch (error) {
    setStatus(
      "err",
      "✗ " + (error instanceof Error ? error.message : "初始化失败")
    );
  }
}

window.addEventListener("admin-tab-change", event => {
  const detail = (event as CustomEvent).detail;
  if (detail !== "map") return;
  requestAnimationFrame(() => {
    ensureChart();
    chart?.resize();
  });
});

window.addEventListener("resize", () => chart?.resize());

void init();
