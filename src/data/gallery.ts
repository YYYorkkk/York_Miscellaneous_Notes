import type { ImageMetadata } from "astro";
import { existsSync, readFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import exifr from "exifr";
import { parse as parseYaml } from "yaml";
import config from "@/config";
import {
  DATE_SEGMENT,
  formatGalleryDate,
  getCameraInfo,
  getExifDate,
  normalizeDate,
  type ExifData,
} from "@/utils/galleryMeta";

export type GalleryImage = ImageMetadata;

export type GalleryPhoto = {
  src: GalleryImage;
  /** 与正面照片同名的 .back 图片（如 DSC08311.back.jpg） */
  backSrc?: GalleryImage;
  title: string;
  description: string;
  location: string;
  date: string;
  /** 相机型号 */
  cameraBody?: string;
  /** 镜头型号 */
  lens?: string;
  /** 拍摄参数，如 28mm · f/5.0 · 1/125s · ISO 100 */
  exposure?: string;
  /** 完整相机信息：型号 · 镜头 · 拍摄参数 */
  camera?: string;
};

export type GalleryItem = {
  /** 按拍摄时间从早到晚的固定编号 */
  no: number;
  /** 主题标题：单张作品为照片标题，多张同系列为 series 名称 */
  title: string;
  location: string;
  date: string;
  description: string;
  /** 单张作品的完整相机信息 */
  camera?: string;
  /** 主题内使用的相机型号（多张自动去重合并） */
  cameraBody?: string;
  /** 主题内使用的镜头（多张自动去重合并） */
  lens?: string;
  /** 封面（系列中的第一张） */
  cover: GalleryPhoto;
  photos: GalleryPhoto[];
};

type SidecarMeta = {
  title?: string;
  description?: string;
  series?: string;
  seriesDescription?: string;
  location?: string;
  date?: string;
  camera?: string;
  cover?: boolean | string;
};

type RawPhoto = GalleryPhoto & {
  dir: string;
  series?: string;
  seriesDescription?: string;
  cover?: boolean;
  sortKey: string;
  stem: string;
};

/** 同一个目录里只要有一张照片的 .md 写了 series，整个目录都归为这个主题 */
type DirectorySeries = {
  name: string;
  description: string;
  coverStem?: string;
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

function toPhoto(photo: RawPhoto): GalleryPhoto {
  return {
    src: photo.src,
    backSrc: photo.backSrc,
    title: photo.title,
    description: photo.description,
    location: photo.location,
    date: photo.date,
    cameraBody: photo.cameraBody,
    lens: photo.lens,
    exposure: photo.exposure,
    camera: photo.camera,
  };
}

function uniqueJoin(values: (string | undefined)[]): string | undefined {
  const unique = [...new Set(values.filter((v): v is string => Boolean(v)))];
  return unique.length > 0 ? unique.join(" / ") : undefined;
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

  const directorySeries = new Map<string, DirectorySeries>();
  const rawPhotos: RawPhoto[] = [];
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
    const sidecarSeries = sidecar.series?.trim() || undefined;
    const isCover =
      sidecar.cover === true ||
      (typeof sidecar.cover === "string" &&
        sidecar.cover.trim().toLowerCase() === "true");
    if (sidecarSeries) {
      const existing = directorySeries.get(dir);
      directorySeries.set(dir, {
        name: sidecarSeries,
        description:
          sidecar.seriesDescription?.trim() || existing?.description || "",
        coverStem: isCover ? stem : existing?.coverStem,
      });
    }
    const rawTitle = sidecar.title?.trim() ?? "";
    const cameraInfo = getCameraInfo(exif);

    rawPhotos.push({
      src,
      backSrc: backIndex.get(`${dir}/${stem}.back`),
      title: rawTitle,
      description: sidecar.description?.trim() ?? "",
      location,
      date,
      cameraBody: cameraInfo.body,
      lens: cameraInfo.lens,
      exposure: cameraInfo.exposure,
      camera: sidecar.camera?.trim() || cameraInfo.camera,
      dir,
      cover: isCover,
      sortKey: key,
      stem,
    });
  }

  // 把目录里的主题信息套用到该目录的所有照片上
  for (const photo of rawPhotos) {
    const seriesDef = directorySeries.get(photo.dir);
    if (!seriesDef) {
      if (!photo.title) photo.title = photo.stem;
      continue;
    }
    photo.series = seriesDef.name;
    photo.seriesDescription = seriesDef.description || undefined;
    photo.cover = photo.stem === seriesDef.coverStem;
  }

  const comparePhotos = (a: RawPhoto, b: RawPhoto) =>
    (a.date || "9999.99.99").localeCompare(b.date || "9999.99.99") ||
    a.sortKey.localeCompare(b.sortKey);

  const seriesGroups = new Map<string, RawPhoto[]>();
  const singles: RawPhoto[] = [];
  for (const photo of rawPhotos) {
    if (photo.series) {
      const list = seriesGroups.get(photo.dir) ?? [];
      list.push(photo);
      seriesGroups.set(photo.dir, list);
    } else {
      singles.push(photo);
    }
  }

  type ThemeDraft = Omit<GalleryItem, "no" | "cover"> & { sortKey: string };
  const themes: ThemeDraft[] = [];

  for (const photo of singles) {
    themes.push({
      title: photo.title,
      location: photo.location,
      date: photo.date,
      description: photo.description,
      camera: photo.camera,
      cameraBody: photo.cameraBody,
      lens: photo.lens,
      photos: [toPhoto(photo)],
      sortKey: photo.sortKey,
    });
  }

  for (const list of seriesGroups.values()) {
    list.sort(comparePhotos);
    const first = list[0];
    const coverPhoto = list.find(photo => photo.cover) ?? first;
    const ordered = [coverPhoto, ...list.filter(photo => photo !== coverPhoto)];
    const description =
      list.find(photo => photo.seriesDescription)?.seriesDescription ??
      list.find(photo => photo.description)?.description ??
      "";
    const dates = list
      .map(photo => photo.date)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    themes.push({
      title: first.series ?? first.stem,
      location: first.location,
      date: dates[0] ?? first.date,
      description,
      cameraBody: uniqueJoin(list.map(photo => photo.cameraBody)),
      lens: uniqueJoin(list.map(photo => photo.lens)),
      photos: ordered.map(toPhoto),
      sortKey: first.sortKey,
    });
  }

  return themes
    .sort((a, b) => {
      const dateA = a.date || "9999.99.99";
      const dateB = b.date || "9999.99.99";
      return dateA.localeCompare(dateB) || a.title.localeCompare(b.title);
    })
    .map(({ sortKey: _sortKey, ...theme }, index) => ({
      ...theme,
      no: index + 1,
      cover: theme.photos[0],
    }));
}

/** 读取 src/content/gallery 下所有照片，按主题分组、按日期从早到晚排序 */
export function getGalleryItems(): Promise<GalleryItem[]> {
  return buildItems();
}
