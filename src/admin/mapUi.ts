import * as echarts from "echarts";

type FootprintCity = {
  name: string;
  matchNames?: string[];
  adcodePrefix?: string;
  coords?: [number, number];
  note?: string;
};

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

function setStatus(type: string, text: string) {
  if (!statusEl) return;
  statusEl.className = "status" + (type ? " " + type : "");
  statusEl.textContent = text;
}

function stripCitySuffix(name: string): string {
  return name
    .trim()
    .replace(/(特别行政区|自治州|自治县|自治旗|地区|盟|市)$/, "")
    .trim();
}

function cityMatchesFeature(
  city: FootprintCity,
  featureName: string,
  adcode: string
): boolean {
  if (city.matchNames?.includes(featureName)) return true;
  if (city.adcodePrefix && adcode.startsWith(city.adcodePrefix)) return true;
  if (!city.matchNames?.length && !city.adcodePrefix) {
    return city.name === stripCitySuffix(featureName);
  }
  return false;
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

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "visited-remove";
    removeBtn.textContent = "移除";
    removeBtn.addEventListener("click", async () => {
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
      }
    });

    row.append(info, removeBtn);
    listEl.appendChild(row);
  }
}

function buildOption() {
  const regions: Array<{
    name: string;
    itemStyle: { areaColor: string; borderColor: string; borderWidth: number };
  }> = [];
  const visited = new Set<string>();
  for (const feature of geoFeatures) {
    if (findMatchedCity(feature)) {
      const name = feature.properties.name;
      if (visited.has(name)) continue;
      visited.add(name);
      regions.push({
        name,
        itemStyle: {
          areaColor: "#93c5fd",
          borderColor: "#507ea8",
          borderWidth: 0.8,
        },
      });
    }
  }

  return {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "item",
      backgroundColor: "#ffffff",
      borderColor: "#e2e8f0",
      textStyle: { color: "#282728", fontSize: 12 },
      formatter: (params: { name: string }) => {
        const feature = geoFeatures.find(
          f => f.properties.name === params.name
        );
        if (!feature) return params.name;
        const matched = findMatchedCity(feature);
        if (matched) {
          return `<strong>${escapeHtml(matched.name)}</strong>${matched.note ? ` · ${escapeHtml(matched.note)}` : ""}<div style="margin-top:4px;font-size:11px;opacity:0.7">已踏足</div>`;
        }
        return `${escapeHtml(params.name)}<div style="margin-top:4px;font-size:11px;opacity:0.7">点击标记为已踏足</div>`;
      },
    },
    geo: {
      map: "china-cities",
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
  chart.setOption(buildOption(), true);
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
  const feature = geoFeatures.find(f => f.properties.name === regionName);
  if (!feature) return;
  const existing = findMatchedCity(feature);
  if (existing) {
    setStatus("ok", `已踏足：${existing.name}`);
    return;
  }

  const adcode = String(feature.properties.adcode ?? "");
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
