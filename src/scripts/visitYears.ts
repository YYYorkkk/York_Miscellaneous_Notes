import { color } from "echarts";
import type { FootprintCity } from "../data/footprints";
import { visitValue, visitsOf, type VisitMode } from "../utils/visits";
import "../styles/visitYears.css";

const palette = ["#fff6b6", "#fec66f", "#fa8051", "#dc3946", "#911537"];
const undated = "#9db5c4";

export function createVisitScale(
  cities: FootprintCity[],
  mode: VisitMode = "latest"
) {
  // 播放期间用完整历史确定色阶，避免同一个年份随播放进度变色。
  const histories = cities.map(visitsOf);
  const years = histories.flat().map(v => v.year);
  const count = mode === "count";
  const label = { first: "首次到访", latest: "最近到访", count: "到访次数" }[
    mode
  ];
  const min = count ? 1 : Math.min(...years);
  const max = count
    ? Math.max(...histories.map(h => h.length))
    : Math.max(...years);
  const single = min === max;

  function fill(year?: number) {
    if (!year) return undated;
    return color.lerp(single ? 1 : (year - min) / (max - min), palette);
  }

  function region(name: string, city: FootprintCity) {
    const value = visitValue(city, mode);
    const areaColor = fill(value);
    return {
      name,
      itemStyle: {
        areaColor,
        borderColor: value ? "#904739" : "#607e92",
        borderWidth: 0.8,
      },
      emphasis: {
        itemStyle: { areaColor, borderColor: "#512431", borderWidth: 1.6 },
      },
    };
  }

  function renderLegend(el: HTMLElement | null, showUndated = true) {
    if (!el) return;
    el.replaceChildren();
    const scale = document.createElement("span");
    scale.className = "visit-scale";
    const bar = document.createElement("span");
    bar.className = "visit-bar";
    if (single) {
      bar.style.background = fill(min);
      scale.append(label, bar, `${min} ${count ? "次" : "年"}`);
    } else {
      bar.style.background = `linear-gradient(to right, ${palette.join(",")})`;
      scale.append(
        label,
        years.length ? String(min) : count ? "少" : "较早",
        bar,
        years.length ? String(max) : count ? "多" : "较近"
      );
    }
    el.append(scale);
    if (showUndated && histories.some(h => !h.length)) {
      const key = document.createElement("span");
      key.className = "visit-scale";
      const swatch = document.createElement("span");
      swatch.className = "visit-bar";
      swatch.style.background = undated;
      key.append(swatch, "已到访 · 年份未填");
      el.append(key);
    }
  }

  return { region, renderLegend };
}
