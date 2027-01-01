import { createWorldGlobe } from "../../src/scripts/worldGlobe";

// All entries are fictional. Repeated years are separate journeys.
const examples = [
  [
    "杭州",
    [2016, 2020, 2024, 2026],
    ["沿西湖走到断桥", "雨天逛茶园", "在运河边散步", "和老朋友重走北山街"],
  ],
  [
    "成都",
    [2018, 2022, 2026],
    ["在人民公园喝盖碗茶", "逛川西的老街", "在玉林路吃了一顿火锅"],
  ],
  ["哈尔滨", [2026], ["第一次看冰灯"]],
  [
    "北京",
    [2017, 2021, 2022, 2022, 2025],
    [
      "穿过故宫的红墙",
      "爬长城",
      "看春天的玉兰",
      "秋天又去了香山",
      "在后海看日落",
    ],
  ],
  ["昆明", [2019, 2023], ["去滇池看海鸥", "逛斗南花市"]],
  [
    "西安",
    [2018, 2020, 2024],
    ["骑行古城墙", "去碑林看拓片", "在大雁塔等天黑"],
  ],
  [
    "厦门",
    [2016, 2019, 2021, 2025],
    ["坐船去鼓浪屿", "沿环岛路看海", "八市吃早餐", "在沙坡尾拍照"],
  ],
  ["青岛", [2017, 2023], ["八大关的夏天", "在栈桥等晚霞"]],
  ["乌鲁木齐", [2024], ["从这里出发去天山"]],
  ["武汉", [2020, 2023, 2025], ["从武昌坐轮渡", "东湖骑行", "看长江边的夜景"]],
  ["广州", [2019, 2022], ["和朋友喝早茶", "在沙面看老建筑"]],
  ["拉萨", [2021], ["沿八廓街慢慢走"]],
  ["上海", [2018, 2025], ["第一次来外滩", "去看一场展览"]],
  ["福州", [2017, 2020], ["三坊七巷的午后", "在闽江边散步"]],
  ["长沙", [2024], ["爬岳麓山"]],
];
// Residence intervals use a start month and the first month after departure.
const periods = [
  [13, 2016, 1, 2019, 9, "在这里读完高中"],
  [5, 2019, 9, 2023, 7, "四年大学生活"],
  [13, 2023, 7, 2024, 3, "毕业后回到家乡"],
  [1, 2024, 3, 2025, 9, "在这里工作了一年半"],
  [0, 2025, 9, 2027, 1, "搬到运河边的新家"],
];
const $ = id => document.getElementById(id);
const cities = examples.map(([name, years, notes]) => {
  const region = name + "市";
  const [x, y, lng, lat] = DEMO_CENTERS[region];
  const path = document.querySelector('[data-city="' + region + '"]');
  return { name, years, notes, x, y, coords: [lng, lat], path, stays: [] };
});
const start = 2016,
  end = 2026;
const month = (y, m) => y * 12 + m - 1;
const date = m =>
  Math.floor(m / 12) + "." + String((m % 12) + 1).padStart(2, "0");
const duration = m =>
  [m >= 12 ? Math.floor(m / 12) + " 年" : "", m % 12 ? (m % 12) + " 个月" : ""]
    .filter(Boolean)
    .join(" ");
const shades = {
  travel: ["#ffdb8d", "#ffa352", "#f47645", "#d94336", "#9d2436"],
  home: ["#b3e2cb", "#7ecdb0", "#3aa78b", "#158272", "#07584f"],
};
let mode = "travel",
  year = end,
  selected,
  timer;
let globe;
const worldCities = [];
const labels = Object.fromEntries(cities.map(c => [c.name, c]));
function simulate(randomize) {
  const indexes = cities.map((_, i) => i);
  if (randomize) {
    for (let i = indexes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indexes[i], indexes[j]] = [indexes[j], indexes[i]];
    }
  }
  for (const c of cities) c.stays = [];
  indexes.forEach((i, j) => {
    const c = cities[i];
    const more = [
      "坐火车去过周末",
      "在老街拍照",
      "和朋友小聚",
      "沿着旧路散步",
      "在这里跨年",
    ];
    c.visits = examples[j][1].map((year, n) => ({
      year,
      note: c.notes[n] ?? more[n],
    }));
  });
  for (const [index, y, m, y2, m2, note] of periods) {
    cities[indexes[index]].stays.push({
      from: month(y, m),
      to: month(y2, m2),
      note,
    });
  }
}
function snapshot(city) {
  const until = month(year + 1, 1);
  const stays = city.stays.filter(s => s.from < until);
  const months = stays.reduce(
    (sum, s) => sum + Math.min(s.to, until) - s.from,
    0
  );
  const visits = city.visits.filter(v => v.year <= year);
  const count = visits.length;
  const active =
    mode === "home"
      ? stays.some(s => s.to >= until)
      : visits.some(v => v.year === year);
  const level =
    mode === "home"
      ? [1, 12, 24, 36, 48].filter(n => months >= n).length
      : Math.min(5, count);
  return { ...city, visits, stays, months, count, active, level };
}
const tag = c =>
  mode === "home" ? "在住" : c.visits[0].year === year ? "初访" : "重游";
function marker(c) {
  const active = c.active;
  const picked = c.name === selected;
  // Move eastern labels offshore and leave the small coastal regions clickable.
  const left = ["西安", "长沙", "杭州", "成都", "昆明", "乌鲁木齐"].includes(
    c.name
  );
  const offset = left ? -10 : 10;
  const color = mode === "home" ? "#00675a" : "#b72e19";
  return (
    '<g transform="translate(' +
    c.x +
    " " +
    c.y +
    ')" data-city="' +
    c.name +
    '市" style="color:' +
    color +
    '">' +
    (active
      ? '<circle class="wave" r="7"/><circle class="wave second" r="7"/>'
      : "") +
    (picked ? '<circle class="focus" r="10"/>' : "") +
    '<circle class="pin" r="' +
    (active || picked ? 4.4 : 2.8) +
    '"/><circle r="9" fill="transparent"/>' +
    (active || picked
      ? '<text x="' +
        offset +
        '" y="-9" text-anchor="' +
        (left ? "end" : "start") +
        '">' +
        c.name +
        "</text>"
      : "") +
    "</g>"
  );
}
function showDetails(c) {
  if (!c) return;
  selected = c.name;
  $("city").value = c.name;
  const residence = mode === "home";
  $("total").textContent = residence ? duration(c.months) : c.count + " 次";
  $("summary").textContent = residence
    ? "累计居住 " + c.months + " 个月 · " + c.stays.length + " 段经历"
    : c.count === 1
      ? c.visits[0].year + " 年首次到访"
      : "初访 " +
        c.visits[0].year +
        " 年 · 最近 " +
        c.visits.at(-1).year +
        " 年";
  const rows = residence
    ? c.stays.map(s => {
        const stop = Math.min(s.to, month(year + 1, 1));
        return [
          date(s.from) +
            " – " +
            (s.to >= month(year + 1, 1) ? "在住" : date(stop - 1)),
          duration(stop - s.from),
          s.note,
        ];
      })
    : c.visits.map((v, i) => [
        v.year + " 年",
        i === 0 ? "初访" : "第 " + (i + 1) + " 次",
        v.note,
      ]);
  $("history").innerHTML = rows
    .reverse()
    .map(
      ([d, t, n]) =>
        "<li><b>" + d + "</b><small>" + t + "</small><p>" + n + "</p></li>"
    )
    .join("");
  $("history").scrollTop = 0;
  document
    .querySelectorAll("#chips button")
    .forEach(b =>
      b.setAttribute("aria-pressed", String(b.dataset.name === c.name))
    );
}
function render() {
  const residence = mode === "home",
    world = mode === "world";
  document.body.dataset.mode = mode;
  document
    .querySelectorAll("[data-tab]")
    .forEach(b =>
      b.setAttribute("aria-pressed", String(b.dataset.tab === mode))
    );
  $("map").style.display = world ? "none" : "block";
  $("world").hidden = !world;
  const state = cities.map(snapshot);
  const shown = state.filter(c => c.level);
  const active = shown.filter(c => c.active);
  const current = shown.find(c => c.name === selected) ?? active[0] ?? shown[0];
  const colors = residence ? shades.home : shades.travel;
  $("year").textContent = year;
  $("caption").textContent = residence
    ? "年末居住地"
    : world
      ? "世界足迹"
      : "旅行足迹";
  $("stats").textContent = residence
    ? "住过 " + shown.length + " 座城市"
    : "走过 " +
      shown.length +
      " 座城市 · " +
      shown.reduce((s, c) => s + c.count, 0) +
      " 次到访";
  $("now").textContent = year + (residence ? " 年末住在" : " 年去过");
  $("chips").innerHTML = active
    .map(
      c =>
        '<button data-name="' +
        c.name +
        '">' +
        c.name +
        " <small>" +
        tag(c) +
        "</small></button>"
    )
    .join("");
  $("city").replaceChildren(...shown.map(c => new Option(c.name, c.name)));
  showDetails(current);
  for (const c of state) {
    c.path.style.fill = colors[c.level - 1] ?? "";
    c.path.classList.toggle("visited", !!c.level);
    c.path.classList.toggle("picked", c.name === selected);
  }
  $("markers").innerHTML = shown.map(marker).join("");
  $("scale").innerHTML = world
    ? "拖动旋转 · 滚轮缩放"
    : (residence ? "累计居住" : "累计到访") +
      '<span class="ramp">' +
      colors
        .map(
          (color, i) =>
            '<span><i style="background:' +
            color +
            '"></i>' +
            (residence
              ? ["<1", "1", "2", "3", "4+"][i]
              : ["1", "2", "3", "4", "5+"][i]) +
            "</span>"
        )
        .join("") +
      "</span>" +
      (residence ? "年" : "次");
  $("pulse-key").textContent = world
    ? "已到访城市"
    : residence
      ? "年末居住地"
      : "当年到访";
  $("hint").textContent = residence
    ? "按月累计居住时长，光圈标出当年 12 月的居住地。"
    : world
      ? "点击地球上的标记查看历史。底图来自 Natural Earth。"
      : "首次到访点亮城市，重游加深颜色。点击色块查看历史。";
  $("slider").value = year;
  $("slider").style.setProperty("--fill", (year - start) * 10 + "%");
  for (const b of $("ticks").children)
    b.setAttribute("aria-current", String(Number(b.textContent) === year));
  if (world) {
    worldCities.splice(0, worldCities.length, ...shown);
    globe?.refresh();
  }
}
function choose(name) {
  if (name === "ALL") {
    globe?.focus();
    return;
  }
  const city = labels[name];
  if (!city || !snapshot(city).level) return;
  pause();
  selected = name;
  render();
  if (mode === "world") globe?.focus(worldCities.find(c => c.name === name));
}
$("stage").addEventListener("click", e => {
  const target = e.target.closest("[data-city]");
  if (target) choose(target.dataset.city.replace(/市$/, ""));
});
$("city").onchange = e => choose(e.target.value);
$("chips").onclick = e => {
  const b = e.target.closest("button");
  if (b) choose(b.dataset.name);
};
function pause() {
  clearInterval(timer);
  timer = undefined;
  $("play-icon").textContent = "▶";
  $("play-text").textContent = "播放";
  $("play").setAttribute("aria-label", "播放时间轴");
}
function seek(y) {
  selected = undefined;
  year = y;
  if (y === end) pause();
  render();
}
$("play").onclick = () => {
  if (timer) return pause();
  if (year === end) seek(start);
  $("play-icon").textContent = "Ⅱ";
  $("play-text").textContent = "暂停";
  $("play").setAttribute("aria-label", "暂停时间轴");
  timer = setInterval(() => seek(year + 1), 1900);
};
$("slider").oninput = e => {
  pause();
  seek(Number(e.target.value));
};
for (let y = start; y <= end; y++) {
  const b = document.createElement("button");
  b.textContent = y;
  b.onclick = () => {
    pause();
    seek(y);
  };
  $("ticks").append(b);
}
$("shuffle").onclick = () => {
  pause();
  simulate(true);
  globe?.focus();
  seek(year);
};
let loading = false;
document.querySelectorAll("[data-tab]").forEach(
  btn =>
    (btn.onclick = async () => {
      pause();
      mode = btn.dataset.tab;
      selected = undefined;
      globe?.focus();
      render();
      if (mode === "world" && !globe && !loading) {
        loading = true;
        try {
          globe = await createWorldGlobe(
            $("world"),
            worldCities,
            choose,
            new AbortController().signal
          );
        } catch {
          $("hint").textContent = "地球加载失败，请重新选择世界地图。";
        } finally {
          loading = false;
        }
      }
    })
);
simulate(false);
render();
