// Run with node demo/footprints/build.mjs. The standalone demo never imports the blog's visit data.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { geoConicEqualArea } from "d3-geo";
import { build } from "vite";

const dir = fileURLToPath(new URL(".", import.meta.url));
const read = file => readFile(new URL(file, import.meta.url), "utf8");
const { features } = JSON.parse(
  await read("../../public/geo/china-cities.json")
);
const isInset = f =>
  ["460300", "100000_JD"].includes(String(f.properties.adcode));
const project = geoConicEqualArea()
  .rotate([-105, 0])
  .center([0, 36])
  .parallels([25, 47])
  .scale(1)
  .translate([0, 0]);
const bounds = [Infinity, Infinity, -Infinity, -Infinity];
const rings = f =>
  f.geometry.type === "Polygon"
    ? f.geometry.coordinates
    : f.geometry.coordinates.flat();
for (const f of features.filter(f => !isInset(f))) {
  for (const ring of rings(f))
    for (const pt of ring) {
      const [x, y] = project(pt);
      bounds[0] = Math.min(bounds[0], x);
      bounds[1] = Math.min(bounds[1], y);
      bounds[2] = Math.max(bounds[2], x);
      bounds[3] = Math.max(bounds[3], y);
    }
}
const [left, top, right, bottom] = bounds;
const scale = Math.min(765 / (right - left), 515 / (bottom - top));
project
  .scale(scale)
  .translate([
    400 - (scale * (left + right)) / 2,
    274 - (scale * (top + bottom)) / 2,
  ]);
const centers = {};
const regions = features
  .map(f => {
    const { name, center } = f.properties;
    if (center) centers[name] = [...project(center).map(Math.round), ...center];
    const projectPoint = isInset(f)
      ? ([lng, lat]) => [728 + (lng - 114) * 5.6, 468 + (14 - lat) * 5.6]
      : project;
    const path = rings(f)
      .map(ring => {
        let prev;
        const points = [];
        for (const pt of ring) {
          const [x, y] = projectPoint(pt);
          if (prev && (prev[0] - x) ** 2 + (prev[1] - y) ** 2 < 0.14) continue;
          points.push(Math.round(x * 10) / 10 + "," + Math.round(y * 10) / 10);
          prev = [x, y];
        }
        return points.length >= 2 ? "M" + points.join(" ") + "Z" : "";
      })
      .join("");
    return '<path data-city="' + name + '" d="' + path + '"/>';
  })
  .join("");
const inset = '<rect class="inset" x="675" y="402" width="105" height="133"/>';
const result = await build({
  configFile: false,
  publicDir: false,
  root: dir,
  build: {
    write: false,
    lib: { entry: dir + "main.js", name: "FootprintDemo", formats: ["iife"] },
    minify: true,
    target: "es2022",
  },
  define: { DEMO_CENTERS: JSON.stringify(centers) },
});
const { output } = Array.isArray(result) ? result[0] : result;
const code = output.find(file => file.type === "chunk").code;
const licenses = await read("../../public/geo/world-licenses.txt");
const css = await read("style.css");
const html = (await read("template.html"))
  .replace("<!-- styles -->", () => "<style>" + css + "</style>")
  .replace("<!-- regions -->", () => inset + regions)
  .replace(
    "<!-- script -->",
    () =>
      "<script>" +
      code.replaceAll("</script", "<\\/script") +
      "</script>\n<!-- " +
      licenses +
      " -->"
  );
await writeFile(dir + "足迹地图演示.html", html);
