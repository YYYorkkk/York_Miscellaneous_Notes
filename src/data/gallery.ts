import type { ImageMetadata } from "astro";
import { existsSync, readFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import exifr from "exifr";
import { parse as parseYaml } from "yaml";
import config from "@/config";
import {
  DATE_SEGMENT,
  formatCamera,
  formatGalleryDate,
  getExifDate,
  normalizeDate,
  type ExifData,
} from "@/utils/galleryMeta";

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

const imageModules = import.meta.glob(
  "/src/content/gallery/**/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}",
  { eager: true, import: "default" }
) as Record<string, GalleryImage>;

function parseSidecar(imagePath: string): SidecarMeta {
  const sidecarPath = imagePath.replace(/\.[^.]+$/, ".md");
  if (!existsSync(sidecarPath)) return {};

  const content = readFileSync(sidecarPath, "utf8");
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
  if (!match) return {};

  return (parseYaml(match[1]) ?? {}) as SidecarMeta;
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
      getExifDate(exif, config.site.timezone) ??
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
