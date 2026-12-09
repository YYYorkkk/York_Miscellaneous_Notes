export type FootprintCity = {
  /** 城市简称，例如 "西安" */
  name: string;
  /** 在 china-cities.json 中匹配的地级市名或 adcode 前缀（直辖市如上海用 adcode 前缀 "31"） */
  matchNames?: string[];
  adcodePrefix?: string;
  /** 城市中心经纬度 [经度, 纬度] */
  coords: [number, number];
  /** 一句话足迹备注 */
  note?: string;
};

/**
 * 已踏足的城市清单（写过带有 location 字段文章的城市也会自动合并进来）
 */
export const VISITED_CITIES: FootprintCity[] = [
  {
    name: "西安",
    matchNames: ["西安市"],
    coords: [108.9402, 34.3416],
    note: "求学之地 · 长安",
  },
  {
    name: "银川",
    matchNames: ["银川市"],
    coords: [106.2309, 38.4872],
    note: "塞上江南",
  },
  {
    name: "福州",
    matchNames: ["福州市"],
    coords: [119.2965, 26.0745],
    note: "有福之州",
  },
  {
    name: "上海",
    adcodePrefix: "31",
    coords: [121.4737, 31.2304],
    note: "黄浦江畔",
  },
];
