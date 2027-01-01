import { color } from "echarts";
import type { FootprintCity } from "../data/footprints";
import { visitValue, type VisitMode } from "../utils/visits";

const palette = ["#fff6b6", "#fec66f", "#fa8051", "#dc3946", "#911537"];
const undated = "#9db5c4";

export function createVisitScale(
  cities: FootprintCity[],
  mode: VisitMode = "first"
) {
  // 播放期间用完整历史确定色阶，避免同一个年份随播放进度变色。
  const values = cities
    .map(city => visitValue(city, mode))
    .filter(value => value !== undefined);
  const count = mode === "count";
  const label = count ? "到访次数" : "初次到访";
  const min = count ? 1 : Math.min(...values);
  const max = Math.max(...values);
  const single = min === max;

  function fill(value?: number) {
    if (value === undefined) return undated;
    return color.lerp(single ? 1 : (value - min) / (max - min), palette);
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
        values.length ? String(min) : count ? "少" : "较早",
        bar,
        values.length ? String(max) : count ? "多" : "较近"
      );
    }
    el.append(scale);
    if (showUndated && values.length < cities.length) {
      const key = document.createElement("span");
      key.className = "visit-scale";
      const swatch = document.createElement("span");
      swatch.className = "visit-bar";
      swatch.style.background = undated;
      key.append(swatch, count ? "次数未记录" : "年份未记录");
      el.append(key);
    }
  }

  return { region, renderLegend };
}
