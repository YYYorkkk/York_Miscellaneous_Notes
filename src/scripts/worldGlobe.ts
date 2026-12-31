import { geoDistance, geoGraticule, geoOrthographic, geoPath } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import atlasUrl from "world-atlas/countries-50m.json?url";
import overview from "world-atlas/countries-110m.json";
import type { FootprintCity } from "../data/footprints";
import { visitLabel } from "../utils/visits";

type Point = [number, number];
type Atlas = Topology<{
  land: GeometryCollection;
  countries: GeometryCollection;
}>;
type Pin = { city: FootprintCity; x: number; y: number };
const home: Point = [108, 29];
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

function prepareAtlas(data: unknown) {
  const atlas = data as Atlas;
  return {
    land: feature(atlas, atlas.objects.land),
    borders: mesh(atlas, atlas.objects.countries, (a, b) => a !== b),
  };
}

export async function createWorldGlobe(
  view: HTMLElement,
  cities: FootprintCity[],
  select: (name: string) => void,
  signal: AbortSignal
) {
  const response = await fetch(atlasUrl, { signal });
  if (!response.ok) throw new Error("World atlas unavailable");
  const atlas = await response.json();
  signal.throwIfAborted();
  const detail = prepareAtlas(atlas);
  const preview = prepareAtlas(overview);
  const grid = geoGraticule().step([15, 15])();
  const canvas = view.querySelector<HTMLCanvasElement>("#world-globe")!;
  const ctx = canvas.getContext("2d")!;
  const label = view.querySelector<HTMLElement>("#globe-label")!;
  const coords = view.querySelector<HTMLElement>("#globe-coords")!;
  const projection = geoOrthographic().precision(0.4);
  const path = geoPath(projection, ctx);
  let [lon, lat] = home;
  let zoom = 1;
  let selected: FootprintCity | undefined;
  let pins: Pin[] = [];
  let frame = 0;
  let settle: number | undefined;

  function draw() {
    frame = 0;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(w * dpr);
    const height = Math.round(h * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const x = w / 2;
    const y = h / 2;
    const r = Math.min(x, y) * 0.9 * zoom;
    const center: Point = [lon, lat];
    projection.translate([x, y]).rotate([-lon, -lat]).scale(r);
    coords.textContent = `${Math.abs(lat).toFixed(1)}°${lat < 0 ? "S" : "N"}  ${Math.abs(lon).toFixed(1)}°${lon < 0 ? "W" : "E"}`;

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.shadowColor = "rgba(32, 117, 165, 0.38)";
    ctx.shadowBlur = 20 * dpr;
    ctx.fillStyle = "#246c94";
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.clip();
    const { land, borders } = settle === undefined ? detail : preview;
    ctx.beginPath();
    path(land);
    ctx.fillStyle = "#b4d6c5";
    ctx.fill();
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = "#d9f4ed";
    ctx.stroke();
    ctx.beginPath();
    path(borders);
    ctx.strokeStyle = "rgba(25, 78, 91, .6)";
    ctx.stroke();
    ctx.beginPath();
    path(grid);
    ctx.strokeStyle = "rgba(227, 249, 255, .33)";
    ctx.stroke();

    const light = ctx.createRadialGradient(
      x - r * 0.38,
      y - r * 0.44,
      0,
      x,
      y,
      r
    );
    light.addColorStop(0, "rgba(220, 254, 255, .38)");
    light.addColorStop(0.6, "rgba(65, 155, 190, .03)");
    light.addColorStop(0.94, "rgba(3, 28, 62, .45)");
    light.addColorStop(1, "rgba(5, 30, 61, .65)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
    const rim = ctx.createRadialGradient(x, y, r * 0.95, x, y, r);
    rim.addColorStop(0, "rgba(141, 226, 255, 0)");
    rim.addColorStop(1, "rgba(165, 235, 255, .7)");
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, w, h);

    pins = [];
    for (const city of cities) {
      if (!city.coords || geoDistance(center, city.coords) >= Math.PI / 2)
        continue;
      const point = projection(city.coords);
      if (!point) continue;
      pins.push({ city, x: point[0], y: point[1] });
    }
    const size = Math.min(4, 1.8 + zoom * 0.48);
    for (const p of pins) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
      ctx.fillStyle = "#e74d28";
      ctx.fill();
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = "#fff8dc";
      ctx.stroke();
    }
    const active = pins.find(p => p.city === selected);
    if (active) {
      ctx.beginPath();
      ctx.arc(active.x, active.y, size + 4, 0, Math.PI * 2);
      ctx.strokeStyle = "#982517";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function refresh() {
    label.hidden = true;
    if (!frame && !view.hidden) frame = requestAnimationFrame(draw);
  }

  // 拖动和连续缩放时使用简化海岸线，停下后恢复精细底图。
  function previewMotion() {
    window.clearTimeout(settle);
    settle = window.setTimeout(() => {
      settle = undefined;
      refresh();
    }, 140);
    refresh();
  }

  function move(dx: number, dy: number) {
    lon = ((((lon + dx + 180) % 360) + 360) % 360) - 180;
    lat = clamp(lat + dy, -90, 90);
    previewMotion();
  }

  function scale(factor: number) {
    zoom = clamp(zoom * factor, 1, 20);
    previewMotion();
  }

  function focus(city?: FootprintCity) {
    selected = city;
    [lon, lat] = city?.coords ?? home;
    zoom = city?.coords ? Math.max(zoom, 5) : 1;
    refresh();
  }

  function nearest(event: PointerEvent) {
    let best: Pin | undefined;
    let distance = event.pointerType === "touch" ? 15 : 9;
    for (const p of pins) {
      const d = Math.hypot(event.offsetX - p.x, event.offsetY - p.y);
      if (d < distance) {
        distance = d;
        best = p;
      }
    }
    return best;
  }

  let drag: { id: number; x: number; y: number; moved: boolean } | undefined;
  canvas.onpointerdown = e => {
    if (e.button !== 0 || drag) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    label.hidden = true;
    canvas.style.cursor = "grabbing";
  };
  canvas.onpointermove = e => {
    if (drag) {
      if (drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      const degrees = 180 / Math.PI / projection.scale();
      move(-dx * degrees, dy * degrees);
      drag.x = e.clientX;
      drag.y = e.clientY;
      return;
    }
    const pin = nearest(e);
    canvas.style.cursor = pin ? "pointer" : "grab";
    label.hidden = !pin;
    if (pin) {
      label.textContent = `${pin.city.name} · ${visitLabel(pin.city)}`;
      label.style.left = `${clamp(pin.x - label.offsetWidth / 2, 4, canvas.clientWidth - label.offsetWidth - 4)}px`;
      label.style.top = `${pin.y > 55 ? pin.y - label.offsetHeight - 10 : pin.y + 10}px`;
    }
  };
  canvas.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    const pin = !drag.moved && nearest(e);
    if (pin) select(pin.city.name);
  };
  canvas.onlostpointercapture = e => {
    if (drag?.id === e.pointerId) {
      drag = undefined;
      canvas.style.cursor = "grab";
    }
  };
  canvas.onpointerleave = () => {
    label.hidden = true;
  };
  canvas.addEventListener(
    "wheel",
    e => {
      if (e.ctrlKey || (zoom === 1 && e.deltaY > 0)) return;
      e.preventDefault();
      scale(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0025));
    },
    { passive: false, signal }
  );
  canvas.onkeydown = e => {
    const step = 12 / zoom;
    switch (e.key) {
      case "ArrowLeft":
        move(-step, 0);
        break;
      case "ArrowRight":
        move(step, 0);
        break;
      case "ArrowUp":
        move(0, step);
        break;
      case "ArrowDown":
        move(0, -step);
        break;
      case "+":
      case "=":
        scale(1.5);
        break;
      case "-":
        scale(1 / 1.5);
        break;
      case "Home":
        select("ALL");
        break;
      default:
        return;
    }
    e.preventDefault();
  };
  view.querySelectorAll<HTMLButtonElement>("[data-globe]").forEach(btn => {
    btn.onclick = () => {
      if (btn.dataset.globe === "reset") select("ALL");
      else scale(btn.dataset.globe === "in" ? 1.5 : 1 / 1.5);
    };
  });
  const observer = new ResizeObserver(refresh);
  observer.observe(canvas);
  signal.addEventListener(
    "abort",
    () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
    },
    { once: true }
  );
  refresh();
  return { focus, refresh };
}
