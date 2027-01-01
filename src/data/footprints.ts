export type Visit = {
  year: number;
  note?: string;
};

export type FootprintCity = {
  /** 城市简称，例如 "西安" */
  name: string;
  /** 每次到访单独记录，同一年可有多条。 */
  visits?: Visit[];
  /** 兼容旧版单次到访，后台保存时转为 visits。 */
  visitYear?: number;
  /** 在 china-cities.json 中匹配的地级市名或 adcode 前缀（直辖市如上海用 adcode 前缀 "31"） */
  matchNames?: string[];
  adcodePrefix?: string;
  /** 城市中心经纬度 [经度, 纬度]（可省略，会自动从地图边界数据读取） */
  coords?: [number, number];
  /** 一句话足迹备注 */
  note?: string;
};

/**
 * 旅行足迹清单。文章的 location 只用于关联文章，不新增旅行足迹。
 */
export const VISITED_CITIES: FootprintCity[] = [
  // 陕西
  { name: "西安", visits: [{ year: 2023, note: "银川中转，西安人称小银川" }, { year: 2026, note: "西交读研" }], matchNames: ["西安市"], coords: [108.9402, 34.3416], note: "求学之地 · 长安" },
  { name: "商洛", visits: [{ year: 2026, note: "终南之山" }], matchNames: ["商洛市"], coords: [109.9398, 33.8683], note: "秦岭南麓" },

  // 宁夏 & 甘肃
  { name: "银川", visits: [{ year: 2003, note: "我出生了" }], matchNames: ["银川市"], coords: [106.2309, 38.4872], note: "塞上江南" },
  { name: "石嘴山", visits: [{ year: 2024, note: "汝箕沟 以及大武口凉皮" }], matchNames: ["石嘴山市"], coords: [106.3762, 39.0133], note: "沙湖芦苇" },
  { name: "兰州", visits: [{ year: 2026, note: "羊肉手抓比银川便宜太多" }], matchNames: ["兰州市"], coords: [103.8236, 36.0580], note: "黄河穿城" },

  // 福建九地市
  { name: "福州", visits: [{ year: 2022, note: "福州大学" }], matchNames: ["福州市"], coords: [119.3062, 26.0753], note: "有福之州" },
  { name: "厦门", visits: [{ year: 2022, note: "with 飞子和辉桑" }, { year: 2024, note: "去厦大参加比赛！" }, { year: 2026, note: "带爸妈去" }], matchNames: ["厦门市"], coords: [118.1102, 24.4905], note: "鹭岛海风" },
  { name: "莆田", visits: [{ year: 2022, note: "去飞子妈妈老家 以及湄洲岛" }], matchNames: ["莆田市"], coords: [119.0076, 25.4310] },
  { name: "三明", visits: [{ year: 2025, note: "考研散心" }], matchNames: ["三明市"], coords: [117.6350, 26.2654] },
  { name: "泉州", visits: [{ year: 2023, note: "五月天演唱会 海底捞的干杯" }], matchNames: ["泉州市"], coords: [118.5894, 24.9089], note: "刺桐古港" },
  { name: "漳州", visits: [{ year: 2024, note: "2024CGSS" }], matchNames: ["漳州市"], coords: [117.6618, 24.5109] },
  { name: "南平", visits: [{ year: 2023, note: "去牢柳家喝茶 爬山" }], matchNames: ["南平市"], coords: [118.1785, 26.6356] },
  { name: "龙岩", visits: [{ year: 2026, note: "离开福建之前去的最后一个地级市" }], matchNames: ["龙岩市"], coords: [117.0298, 25.0916] },
  { name: "宁德", visits: [{ year: 2025, note: "去古田！蘑菇好吃" }, { year: 2026, note: "with lx，在嵛山岛上爬野山" }], matchNames: ["宁德市"], coords: [119.5271, 26.6592] },

  // 华东
  { name: "上海", visits: [{ year: 2019, note: "上海迪士尼 with dm" }], adcodePrefix: "31", coords: [121.4737, 31.2304], note: "黄浦江畔" },
  { name: "南京", visits: [{ year: 2024, note: "老余生日 喜欢红山动物园" }], matchNames: ["南京市"], coords: [118.7674, 32.0415], note: "金陵" },
  { name: "苏州", visits: [{ year: 2019, note: "with dm 姑苏城" }, { year: 2026, note: "许嵩演唱会 大螃蟹好吃！" }], matchNames: ["苏州市"], coords: [120.6196, 31.2994], note: "姑苏园林" },
  { name: "杭州", visits: [{ year: 2019, note: "with dm 还划了船！" }, { year: 2026, note: "with 白 西湖醋鱼也还好？" }], matchNames: ["杭州市"], coords: [120.1536, 30.2875], note: "西湖烟雨" },
  { name: "湖州", visits: [{ year: 2019, note: "猪肉脯好吃！" }], matchNames: ["湖州市"], coords: [120.1024, 30.8672], note: "太湖南岸" },

  // 辽宁 & 山东
  { name: "沈阳", visits: [{ year: 2026, note: "with qz 辉桑的毕业旅行" }], matchNames: ["沈阳市"], coords: [123.4291, 41.7968], note: "盛京故地" },
  { name: "丹东", visits: [{ year: 2026, note: "将军我来看你了" }], matchNames: ["丹东市"], coords: [124.3830, 40.1243], note: "鸭绿江畔" },
  { name: "大连", visits: [{ year: 2026, note: "with qz 辉桑的毕业旅行" }], matchNames: ["大连市"], coords: [121.6186, 38.9146], note: "滨海之城" },
  { name: "济南", visits: [{ year: 2023, note: "with 飞子 辉桑 方子" }], matchNames: ["济南市"], coords: [117.0009, 36.6758], note: "泉城" },
  { name: "青岛", visits: [{ year: 2023, note: "唯一喜欢的啤酒" }], matchNames: ["青岛市"], coords: [120.3552, 36.0830], note: "红瓦绿树" },

  // 华南 & 港澳
  { name: "广州", visits: [{ year: 2026, note: "早茶非常好吃" }], matchNames: ["广州市"], coords: [113.2806, 23.1252], note: "羊城" },
  { name: "珠海", visits: [{ year: 2026, note: "去珠海找lx度过国庆" }], matchNames: ["珠海市"], coords: [113.5540, 22.2250] },
  { name: "汕头", visits: [{ year: 2024, note: "潮汕生腌无法接受。。还有100块钱的果切" }], matchNames: ["汕头市"], coords: [116.7085, 23.3710] },
  { name: "潮州", visits: [{ year: 2024 }], matchNames: ["潮州市"], coords: [116.6323, 23.6617] },
  { name: "揭阳", visits: [{ year: 2024 }], matchNames: ["揭阳市"], coords: [116.3557, 23.5438] },
  { name: "香港", visits: [{ year: 2026, note: "很吵的一座城市" }], adcodePrefix: "81", coords: [114.1694, 22.3193], note: "维港" },
  { name: "澳门", visits: [{ year: 2026, note: "体验比香港好！珍珠撞奶好喝捏" }], adcodePrefix: "82", coords: [113.5439, 22.1987], note: "濠江" },

  // 海南
  { name: "海口", visits: [{ year: 2019, note: "环海南岛之行" }, { year: 2022, note: "疫情回乡" }, { year: 2024, note: "看望奶奶 看望xb和wcy" }, { year: 2025, note: "海口过年" }], matchNames: ["海口市"], coords: [110.3312, 20.0320], note: "椰城" },
  { name: "澄迈", visits: [{ year: 2019 }, { year: 2022 }, { year: 2024 }, { year: 2025 }], matchNames: ["澄迈县"], coords: [110.0071, 19.7371], note: "长寿之乡" },
  { name: "儋州", visits: [{ year: 2025 }], matchNames: ["儋州市"], coords: [109.5768, 19.5175], note: "东坡书院" },
  { name: "三亚", visits: [{ year: 2019 }], matchNames: ["三亚市"], coords: [109.5083, 18.2479], note: "天涯海角" },

  // 华中
  { name: "南昌", visits: [{ year: 2024, note: "2024国庆with bx和wjh" }], matchNames: ["南昌市"], coords: [115.8922, 28.6765], note: "英雄城" },
  { name: "长沙", visits: [{ year: 2026, note: "考研复试结束后with dg" }], matchNames: ["长沙市"], coords: [112.9823, 28.1941], note: "湘江北去" },
  { name: "武汉", visits: [{ year: 2023, note: "在地铁站上被骗钱。。" }], matchNames: ["武汉市"], coords: [114.2986, 30.5844], note: "江城" },

  // 西南
  { name: "成都", visits: [{ year: 2025, note: "第一次去中国社会学年会！" }], matchNames: ["成都市"], coords: [104.0657, 30.6595], note: "天府之国" },
  {
    name: "重庆主城区",
    visits: [{ year: 2015, note: "回外婆家过年！" }, { year: 2019, note: "回外婆家过年！" }, { year: 2022, note: "高铁结束 去看外婆" }, { year: 2025, note: "回外婆家过年！" }],
    matchNames: ["重庆主城区"],
    coords: [106.5516, 29.5630],
    note: "两江交汇 · 山城",
  },
  { name: "文昌", visits: [{ year: 2019 }], matchNames: ["文昌市"], coords: [110.753975, 19.612986] },
  { name: "吴忠", visits: [{ year: 2026, note: "早茶不错" }], matchNames: ["吴忠市"], coords: [106.199409, 37.986165] },
  { name: "中卫", visits: [{ year: 2014, note: "沙坡头" }, { year: 2023 }], matchNames: ["中卫市"], coords: [105.189568, 37.514951] },
  { name: "镇江", visits: [{ year: 2019 }], matchNames: ["镇江市"], coords: [119.452753, 32.204402] },
  { name: "开州区", visits: [{ year: 2015 }, { year: 2019 }, { year: 2022 }, { year: 2025 }], matchNames: ["开州区"], coords: [108.413317, 31.167735] },
  { name: "万州区", visits: [{ year: 2015 }, { year: 2019 }, { year: 2022 }, { year: 2025 }], matchNames: ["万州区"], coords: [108.380246, 30.807807] },
  { name: "咸阳", visits: [{ year: 2026 }], matchNames: ["咸阳市"], coords: [108.705117, 34.333439] },
  { name: "武隆区", visits: [{ year: 2022 }], matchNames: ["武隆区"], coords: [107.75655, 29.32376] },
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
