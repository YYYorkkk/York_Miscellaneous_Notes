import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { resolveTimezone } from "./resolveTimezone";

dayjs.extend(utc);
dayjs.extend(timezone);

export type ExifData = Record<string, unknown>;

export const DATE_SEGMENT = /^(\d{4})[.-](\d{1,2})[.-](\d{1,2})$/;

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

export type CameraInfo = {
  /** 相机型号，如 Sony A7C II */
  body?: string;
  /** 镜头型号，如 E 28-200mm F2.8-5.6 A071 */
  lens?: string;
  /** 拍摄参数，如 28mm · f/5.0 · 1/125s · ISO 100 */
  exposure?: string;
  /** 完整相机信息（body · lens · exposure） */
  camera?: string;
};

function formatCameraBody(exif: ExifData): string | undefined {
  const make = typeof exif.Make === "string" ? exif.Make.trim() : "";
  const model = typeof exif.Model === "string" ? exif.Model.trim() : "";
  if (!model) return undefined;
  const brand = make
    ? make.charAt(0).toUpperCase() + make.slice(1).toLowerCase()
    : "";
  const mapped = CAMERA_MODEL_NAMES[model];
  if (mapped) return brand ? `${brand} ${mapped}` : mapped;
  if (brand && !model.toLowerCase().startsWith(brand.toLowerCase())) {
    return `${brand} ${model}`;
  }
  return model;
}

function formatLens(exif: ExifData): string | undefined {
  const raw =
    typeof exif.LensModel === "string"
      ? exif.LensModel.trim()
      : typeof exif.Lens === "string"
        ? exif.Lens.trim()
        : "";
  if (!raw || /^[-—]+$/.test(raw) || raw.toLowerCase() === "unknown") {
    return undefined;
  }
  return raw;
}

function formatExposure(exif: ExifData): string | undefined {
  const parts: string[] = [];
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

export function getCameraInfo(exif: ExifData | undefined): CameraInfo {
  if (!exif) return {};
  const body = formatCameraBody(exif);
  const lens = formatLens(exif);
  const exposure = formatExposure(exif);
  const camera =
    [body, lens, exposure].filter(Boolean).join(" · ") || undefined;
  return { body, lens, exposure, camera };
}

export function formatCamera(exif: ExifData | undefined): string | undefined {
  return getCameraInfo(exif).camera;
}

export function normalizeDate(value: string): string | undefined {
  const match = DATE_SEGMENT.exec(value.trim());
  if (!match) return undefined;
  const [, year, month, day] = match;
  const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return dayjs(date).isValid() && dayjs(date).format("YYYY-MM-DD") === date
    ? date
    : undefined;
}

export function formatGalleryDate(isoDate: string): string {
  return isoDate.replaceAll("-", ".");
}

export function getExifDate(
  exif: ExifData | undefined,
  siteTimezone: string
): string | undefined {
  const raw = exif?.DateTimeOriginal;
  if (!(raw instanceof Date) || Number.isNaN(raw.getTime())) return undefined;
  return dayjs(raw).tz(resolveTimezone(siteTimezone)).format("YYYY.MM.DD");
}
