import type { FootprintCity } from "../data/footprints";

export function stripCitySuffix(name: string) {
  return name
    .trim()
    .replace(/(特别行政区|自治州|自治县|自治旗|地区|盟|市)$/, "")
    .trim();
}

// 前台、后台预览和保存时必须匹配同一块区域。
export function cityMatchesFeature(
  city: FootprintCity,
  featureName: string,
  adcode: string
) {
  if (city.matchNames?.includes(featureName)) return true;
  // 兼容旧版以整个重庆市为单位保存的足迹，避免误点亮外围区县。
  if (city.adcodePrefix === "50") return featureName === "重庆主城区";
  if (city.adcodePrefix) return adcode.startsWith(city.adcodePrefix);
  return !city.matchNames?.length && city.name === stripCitySuffix(featureName);
}
