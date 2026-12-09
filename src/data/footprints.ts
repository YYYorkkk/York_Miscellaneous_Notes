export type FootprintCity = {
  /** 城市简称，例如 "西安" */
  name: string;
  /** 在 china-cities.json 中匹配的地级市名或 adcode 前缀（直辖市如上海用 adcode 前缀 "31"） */
  matchNames?: string[];
  adcodePrefix?: string;
  /** 城市中心经纬度 [经度, 纬度]（可省略，会自动从地图边界数据读取） */
  coords?: [number, number];
  /** 一句话足迹备注 */
  note?: string;
};

/**
 * 已踏足的城市清单（写过带有 location 字段文章的城市也会自动合并进来）
 */
export const VISITED_CITIES: FootprintCity[] = [
  // 陕西
  { name: "西安", matchNames: ["西安市"], coords: [108.9402, 34.3416], note: "求学之地 · 长安" },
  { name: "商洛", matchNames: ["商洛市"], coords: [109.9398, 33.8683], note: "秦岭南麓" },

  // 宁夏 & 甘肃
  { name: "银川", matchNames: ["银川市"], coords: [106.2309, 38.4872], note: "塞上江南" },
  { name: "石嘴山", matchNames: ["石嘴山市"], coords: [106.3762, 39.0133], note: "沙湖芦苇" },
  { name: "兰州", matchNames: ["兰州市"], coords: [103.8236, 36.0580], note: "黄河穿城" },

  // 福建九地市
  { name: "福州", matchNames: ["福州市"], coords: [119.3062, 26.0753], note: "有福之州" },
  { name: "厦门", matchNames: ["厦门市"], coords: [118.1102, 24.4905], note: "鹭岛海风" },
  { name: "莆田", matchNames: ["莆田市"], coords: [119.0076, 25.4310] },
  { name: "三明", matchNames: ["三明市"], coords: [117.6350, 26.2654] },
  { name: "泉州", matchNames: ["泉州市"], coords: [118.5894, 24.9089], note: "刺桐古港" },
  { name: "漳州", matchNames: ["漳州市"], coords: [117.6618, 24.5109] },
  { name: "南平", matchNames: ["南平市"], coords: [118.1785, 26.6356] },
  { name: "龙岩", matchNames: ["龙岩市"], coords: [117.0298, 25.0916] },
  { name: "宁德", matchNames: ["宁德市"], coords: [119.5271, 26.6592] },

  // 华东
  { name: "上海", adcodePrefix: "31", coords: [121.4737, 31.2304], note: "黄浦江畔" },
  { name: "南京", matchNames: ["南京市"], coords: [118.7674, 32.0415], note: "金陵" },
  { name: "苏州", matchNames: ["苏州市"], coords: [120.6196, 31.2994], note: "姑苏园林" },
  { name: "杭州", matchNames: ["杭州市"], coords: [120.1536, 30.2875], note: "西湖烟雨" },
  { name: "湖州", matchNames: ["湖州市"], coords: [120.1024, 30.8672], note: "太湖南岸" },

  // 辽宁 & 山东
  { name: "沈阳", matchNames: ["沈阳市"], coords: [123.4291, 41.7968], note: "盛京故地" },
  { name: "丹东", matchNames: ["丹东市"], coords: [124.3830, 40.1243], note: "鸭绿江畔" },
  { name: "大连", matchNames: ["大连市"], coords: [121.6186, 38.9146], note: "滨海之城" },
  { name: "济南", matchNames: ["济南市"], coords: [117.0009, 36.6758], note: "泉城" },
  { name: "青岛", matchNames: ["青岛市"], coords: [120.3552, 36.0830], note: "红瓦绿树" },

  // 华南 & 港澳
  { name: "广州", matchNames: ["广州市"], coords: [113.2806, 23.1252], note: "羊城" },
  { name: "珠海", matchNames: ["珠海市"], coords: [113.5540, 22.2250] },
  { name: "汕头", matchNames: ["汕头市"], coords: [116.7085, 23.3710] },
  { name: "潮州", matchNames: ["潮州市"], coords: [116.6323, 23.6617] },
  { name: "揭阳", matchNames: ["揭阳市"], coords: [116.3557, 23.5438] },
  { name: "香港", adcodePrefix: "81", coords: [114.1694, 22.3193], note: "维港" },
  { name: "澳门", adcodePrefix: "82", coords: [113.5439, 22.1987], note: "濠江" },

  // 海南
  { name: "海口", matchNames: ["海口市"], coords: [110.3312, 20.0320], note: "椰城" },
  { name: "澄迈", matchNames: ["澄迈县"], coords: [110.0071, 19.7371], note: "长寿之乡" },
  { name: "儋州", matchNames: ["儋州市"], coords: [109.5768, 19.5175], note: "东坡书院" },
  { name: "三亚", matchNames: ["三亚市"], coords: [109.5083, 18.2479], note: "天涯海角" },

  // 华中
  { name: "南昌", matchNames: ["南昌市"], coords: [115.8922, 28.6765], note: "英雄城" },
  { name: "长沙", matchNames: ["长沙市"], coords: [112.9823, 28.1941], note: "湘江北去" },
  { name: "武汉", matchNames: ["武汉市"], coords: [114.2986, 30.5844], note: "江城" },

  // 西南
  { name: "成都", matchNames: ["成都市"], coords: [104.0657, 30.6595], note: "天府之国" },
  {
    name: "重庆主城区",
    matchNames: [
      "渝中区",
      "江北区",
      "南岸区",
      "沙坪坝区",
      "九龙坡区",
      "大渡口区",
      "渝北区",
      "巴南区",
      "北碚区",
    ],
    coords: [106.5516, 29.5630],
    note: "两江交汇 · 山城",
  },
  { name: "重庆万州", matchNames: ["万州区"], coords: [108.3802, 30.8078], note: "平湖万州" },
];

export type TravelPlanItem = {
  period: string;
  route: string;
  note?: string;
};

/**
 * 过往旅行回顾 & 未来旅行计划（可在地图页下方展示，随时在此增删）
 */
export const PAST_TRIPS: TravelPlanItem[] = [
  { period: "过往行迹", route: "福建九市 · 环省漫游", note: "从闽东山海到闽南古港" },
  { period: "过往行迹", route: "粤东 & 珠三角 · 广州 / 珠海 / 潮汕 / 港澳", note: "岭南与南海风物" },
  { period: "过往行迹", route: "川渝鄂赣湘 · 成都 / 重庆 / 武汉 / 长沙 / 南昌", note: "长江流域城市切片" },
  { period: "过往行迹", route: "江浙沪 & 胶辽 · 沪宁苏杭湖 / 济青 / 丹东大连", note: "东部沿海与江南" },
];

export const FUTURE_PLANS: TravelPlanItem[] = [
  { period: "2027-4?", route: "北京", note: "白天想夜里哭 做梦都想去北京" },
  { period: "计划中", route: "河西走廊 · 武威 / 张掖 / 酒泉 / 敦煌", note: "沿丝绸之路向西" },
  { period: "计划中", route: "云南 · 大理 / 丽江 / 腾冲", note: "西南边陲田野与山水" },
  { period: "计划中", route: "新疆 · 北疆环线 / 伊犁", note: "草原、雪山与地理尺度" },
];
