import type { ImageMetadata } from "astro";
import { existsSync, readFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import exifr from "exifr";
import { parse as parseYaml } from "yaml";
import config from "@/config";
import { resolveTimezone } from "@/utils/resolveTimezone";

dayjs.extend(utc);
dayjs.extend(timezone);

export type GalleryImage = ImageMetadata;

export type GalleryItem = {
  /** 按拍摄时间从早到晚的固定编号 */
  no: number;
  title: string;
  src: GalleryImage;
  /** 与正面照片同名的 .back 图片（如 DSC08311.back.jpg） */
  backSrc?: GalleryImage;
  location: string;
  date: string;
  camera?: string;
  description: string;
};

type SidecarMeta = {
  title?: string;
  description?: string;
  location?: string;
  date?: string;
  camera?: string;
};

type ExifData = Record<string, unknown>;

const imageModules = import.meta.glob(
  "/src/content/gallery/**/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}",
  { eager: true, import: "default" }
) as Record<string, GalleryImage>;

const CAMERA_MODEL_NAMES: Record<string, string> = {
  "ILCE-7": "A7",
  "ILCE-7M2": "A7 II",
  "ILCE-7M3": "A7 III",
  "ILCE-7M4": "A7 IV",
  "ILCE-7C": "A7C",
  "ILCE-7CM2": "A7C II",
  "ILCE-7CR": "A7CR",
  "ILCE-7RM2": "A7R II",
  "ILCE-7RM3": "A7R III",
  "ILCE-7RM4": "A7R IV",
  "ILCE-7RM5": "A7R V",
  "ILCE-7SM3": "A7S III",
  "ILCE-9": "A9",
  "ILCE-9M2": "A9 II",
  "ILCE-9M3": "A9 III",
};

const DATE_SEGMENT = /^(\d{4})[.-](\d{1,2})[.-](\d{1,2})$/;

function parseSidecar(imagePath: string): SidecarMeta {
  const sidecarPath = imagePath.replace(/\.[^.]+$/, ".md");
  if (!existsSync(sidecarPath)) return {};

  const content = readFileSync(sidecarPath, "utf8");
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
  if (!match) return {};

  return (parseYaml(match[1]) ?? {}) as SidecarMeta;
}

function formatCamera(exif: ExifData | undefined): string | undefined {
  if (!exif) return undefined;
  const parts: string[] = [];

  const make = typeof exif.Make === "string" ? exif.Make.trim() : "";
  const model = typeof exif.Model === "string" ? exif.Model.trim() : "";
  if (model) {
    const brand = make
      ? make.charAt(0).toUpperCase() + make.slice(1).toLowerCase()
      : "";
    const mapped = CAMERA_MODEL_NAMES[model];
    if (mapped) {
      parts.push(brand ? `${brand} ${mapped}` : mapped);
    } else if (brand && !model.toLowerCase().startsWith(brand.toLowerCase())) {
      parts.push(`${brand} ${model}`);
    } else {
      parts.push(model);
    }
  }

  if (typeof exif.FocalLength === "number") {
    parts.push(`${Math.round(exif.FocalLength)}mm`);
  }
  if (typeof exif.FNumber === "number") {
    parts.push(`f/${exif.FNumber.toFixed(1)}`);
  }
  if (typeof exif.ExposureTime === "number" && exif.ExposureTime > 0) {
    const exposure = exif.ExposureTime;
    parts.push(
      exposure < 1 ? `1/${Math.round(1 / exposure)}s` : `${exposure}s`
    );
  }
  if (typeof exif.ISO === "number") {
    parts.push(`ISO ${exif.ISO}`);
  }

  return parts.length > 0 ? parts.join(" · ") : undefined;
}

function normalizeDate(value: string): string | undefined {
  const match = DATE_SEGMENT.exec(value.trim());
  if (!match) return undefined;
  const [, year, month, day] = match;
  const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return dayjs(date).isValid() && dayjs(date).format("YYYY-MM-DD") === date
    ? date
    : undefined;
}

function formatGalleryDate(isoDate: string): string {
  return isoDate.replaceAll("-", ".");
}

function getExifDate(exif: ExifData | undefined): string | undefined {
  const raw = exif?.DateTimeOriginal;
  if (!(raw instanceof Date) || Number.isNaN(raw.getTime())) return undefined;
  return dayjs(raw)
    .tz(resolveTimezone(config.site.timezone))
    .format("YYYY.MM.DD");
}

async function buildItems(): Promise<GalleryItem[]> {
  const backIndex = new Map<string, GalleryImage>();
  for (const [key, meta] of Object.entries(imageModules)) {
    const file = basename(key);
    if (!file.includes(".back.")) continue;
    const dir = key.slice(0, key.lastIndexOf("/"));
    const stem = file.replace(/\.[^.]+$/, "");
    backIndex.set(`${dir}/${stem}`, meta);
  }

  const items: GalleryItem[] = [];
  for (const [key, src] of Object.entries(imageModules)) {
    const file = basename(key);
    if (file.includes(".back.")) continue;

    const dir = key.slice(0, key.lastIndexOf("/"));
    const segments = key.replace(/^\/src\/content\/gallery\//, "").split("/");
    const dirs = segments.slice(0, -1);
    const absolutePath = join(process.cwd(), key.replace(/^\//, ""));

    let exif: ExifData | undefined;
    try {
      exif = (await exifr.parse(readFileSync(absolutePath), {
        tiff: true,
        exif: true,
      })) as ExifData | undefined;
    } catch {
      exif = undefined;
    }

    const sidecar = parseSidecar(absolutePath);
    const dirDate = dirs.map(normalizeDate).find(Boolean);
    const sidecarDate = sidecar.date ? normalizeDate(sidecar.date) : undefined;
    const date =
      (sidecarDate && formatGalleryDate(sidecarDate)) ??
      (dirDate && formatGalleryDate(dirDate)) ??
      getExifDate(exif) ??
      "";
    const location =
      sidecar.location?.trim() ||
      dirs.find(segment => !DATE_SEGMENT.test(segment)) ||
      "未注明地点";
    const stem = basename(file, extname(file));

    items.push({
      no: 0,
      title: sidecar.title?.trim() || stem,
      src,
      backSrc: backIndex.get(`${dir}/${stem}.back`),
      location,
      date,
      camera: sidecar.camera?.trim() || formatCamera(exif),
      description: sidecar.description?.trim() ?? "",
    });
  }

  return items
    .sort((a, b) => {
      const dateA = a.date || "9999.99.99";
      const dateB = b.date || "9999.99.99";
      return dateA.localeCompare(dateB) || a.title.localeCompare(b.title);
    })
    .map((item, index) => ({ ...item, no: index + 1 }));
}

/** 读取 src/content/gallery 下所有照片，按日期从早到晚排序 */
export function getGalleryItems(): Promise<GalleryItem[]> {
  return buildItems();
}
