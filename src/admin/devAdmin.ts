import type { IncomingMessage, ServerResponse } from "node:http";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import exifr from "exifr";
import sharp from "sharp";
import type { Plugin } from "vite";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import siteConfig from "../../astro-paper.config";
import {
  formatCamera,
  getExifDate,
  normalizeDate,
  type ExifData,
} from "../utils/galleryMeta";

const SITE_TIMEZONE =
  (siteConfig.site as { timezone?: string }).timezone ?? "Asia/Shanghai";
const CATEGORIES = ["日常", "行旅", "思考", "技术"];
const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const NAME_DATE_RE = /^(\d{4})\.(\d{1,2})\.(\d{1,2})$/;
const MAX_IMAGE_DIMENSION = 2560;
const JPEG_QUALITY = 82;

class AdminHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

async function readRawBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

async function readFormData(
  req: IncomingMessage,
  pathname: string
): Promise<FormData> {
  const raw = await readRawBody(req);
  const request = new Request(`http://localhost${pathname}`, {
    method: "POST",
    headers: {
      "content-type": req.headers["content-type"] ?? "",
    },
    body: new Uint8Array(raw),
  });
  return request.formData();
}

async function readJsonBody(
  req: IncomingMessage
): Promise<Record<string, unknown>> {
  const raw = await readRawBody(req);
  try {
    const parsed = JSON.parse(raw.toString("utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    throw new AdminHttpError(400, "请求数据格式错误");
  }
}

function sanitizeSegment(value: string): string {
  return value
    .trim()
    .replace(/[\\/:*?"<>|\n\r\t]/g, "")
    .replace(/^\.+$/, "");
}

function splitFrontmatter(content: string): {
  data: Record<string, unknown>;
  body: string;
} {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(content);
  if (!match) return { data: {}, body: content };
  const parsed = parseYaml(match[1]);
  return {
    data:
      parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)
        : {},
    body: content.slice(match[0].length),
  };
}

function toIsoDateInput(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  if (typeof value === "string") {
    const normalized = normalizeDate(value);
    if (normalized) return normalized;
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return toIsoDateInput(date);
  }
  return undefined;
}

async function compressImage(buffer: Buffer, ext: string): Promise<Buffer> {
  try {
    const image = sharp(buffer).rotate().resize({
      width: MAX_IMAGE_DIMENSION,
      height: MAX_IMAGE_DIMENSION,
      fit: "inside",
      withoutEnlargement: true,
    });
    if (ext === ".png") {
      return await image.png({ compressionLevel: 9 }).toBuffer();
    }
    if (ext === ".webp") {
      return await image.webp({ quality: JPEG_QUALITY }).toBuffer();
    }
    return await image
      .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
      .keepExif()
      .toBuffer();
  } catch {
    return buffer;
  }
}

async function inspectPhoto(buffer: Buffer, filename: string) {
  let exif: ExifData | undefined;
  try {
    exif = (await exifr.parse(buffer, { tiff: true, exif: true })) as
      ExifData | undefined;
  } catch {
    exif = undefined;
  }

  let width: number | undefined;
  let height: number | undefined;
  let format: string | undefined;
  try {
    const meta = await sharp(buffer).metadata();
    width = meta.width;
    height = meta.height;
    format = meta.format;
  } catch {
    // 有些图片无法用 sharp 读取尺寸，不影响上传
  }

  const camera = formatCamera(exif);
  const galleryDate = getExifDate(exif, SITE_TIMEZONE);
  const date = galleryDate ? galleryDate.replaceAll(".", "-") : undefined;

  return {
    ok: true,
    filename,
    size: buffer.byteLength,
    width,
    height,
    format,
    camera: camera ?? "",
    date: date ?? "",
    exifFound: Boolean(camera || date),
  };
}

async function handleGalleryInspect(
  req: IncomingMessage,
  pathname: string,
  res: ServerResponse
) {
  const form = await readFormData(req, pathname);
  const photo = form.get("photo");
  if (!(photo instanceof Blob)) {
    throw new AdminHttpError(400, "没有收到照片文件");
  }
  const filename =
    photo instanceof File && photo.name ? photo.name : "photo.jpg";
  const buffer = Buffer.from(await photo.arrayBuffer());
  sendJson(res, 200, await inspectPhoto(buffer, filename));
}

async function handleGallerySave(
  req: IncomingMessage,
  pathname: string,
  res: ServerResponse,
  root: string
) {
  const form = await readFormData(req, pathname);
  const photo = form.get("photo");
  if (!(photo instanceof Blob)) {
    throw new AdminHttpError(400, "没有收到照片文件");
  }

  const originalName =
    photo instanceof File && photo.name
      ? photo.name
      : `photo-${Date.now()}.jpg`;
  const ext = path.extname(originalName).toLowerCase();
  if (!IMAGE_EXTS.has(ext)) {
    throw new AdminHttpError(400, "仅支持 jpg / jpeg / png / webp 图片");
  }
  const stem = sanitizeSegment(
    path.basename(originalName, path.extname(originalName))
  );
  if (!stem) throw new AdminHttpError(400, "照片文件名无效");

  const location = sanitizeSegment(String(form.get("location") ?? ""));
  if (!location) throw new AdminHttpError(400, "请填写地点");

  const dateValue = normalizeDate(String(form.get("date") ?? ""));
  if (!dateValue) throw new AdminHttpError(400, "日期格式不正确");

  const title = String(form.get("title") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const series = String(form.get("series") ?? "")
    .replace(/\r?\n/g, " ")
    .trim();
  const cameraOverride = String(form.get("camera") ?? "").trim();
  const overwrite = String(form.get("overwrite") ?? "") === "true";
  const cover = String(form.get("cover") ?? "") === "true";
  const kind = String(form.get("kind") ?? "single").trim();
  if (cover && !series) {
    throw new AdminHttpError(400, "只有组合式照片（填写主题）才能设为封面");
  }

  const dateDir = path.join(
    root,
    "src",
    "content",
    "gallery",
    location,
    dateValue.replaceAll("-", ".")
  );
  const photoPath = path.join(dateDir, `${stem}${ext}`);
  const sidecarPath = path.join(dateDir, `${stem}.md`);

  if (existsSync(photoPath) && !overwrite) {
    throw new AdminHttpError(
      409,
      `文件已存在：${path.relative(root, photoPath).replaceAll("\\", "/")}`
    );
  }

  await mkdir(dateDir, { recursive: true });
  const originalPhoto = Buffer.from(await photo.arrayBuffer());
  const compressedPhoto = await compressImage(originalPhoto, ext);
  const photoBuffer =
    compressedPhoto.byteLength < originalPhoto.byteLength
      ? compressedPhoto
      : originalPhoto;
  await writeFile(photoPath, photoBuffer);

  let backPath: string | undefined;
  let originalBackSize: number | undefined;
  let backSize: number | undefined;
  const back = form.get("back");
  if (back instanceof Blob && back.size > 0) {
    const backName = back instanceof File && back.name ? back.name : "back.jpg";
    const backExt = path.extname(backName).toLowerCase() || ext;
    if (!IMAGE_EXTS.has(backExt)) {
      throw new AdminHttpError(
        400,
        "明信片背面仅支持 jpg / jpeg / png / webp 图片"
      );
    }
    backPath = path.join(dateDir, `${stem}.back${backExt}`);
    const originalBack = Buffer.from(await back.arrayBuffer());
    const compressedBack = await compressImage(originalBack, backExt);
    const backBuffer =
      compressedBack.byteLength < originalBack.byteLength
        ? compressedBack
        : originalBack;
    originalBackSize = originalBack.byteLength;
    backSize = backBuffer.byteLength;
    await writeFile(backPath, backBuffer);
  }

  let detectedCamera = "";
  try {
    const exif = (await exifr.parse(await readFile(photoPath), {
      tiff: true,
      exif: true,
    })) as ExifData | undefined;
    detectedCamera = formatCamera(exif) ?? "";
  } catch {
    detectedCamera = "";
  }

  // 主题信息只写在封面的 .md 里；同目录其他照片不用写系列字段
  const frontmatter: Record<string, string | boolean> = {};
  if (kind === "series") {
    if (!series) {
      throw new AdminHttpError(400, "组合式照片需要填写主题 / 系列名称");
    }
    if (cover) {
      frontmatter.series = series;
      if (description) frontmatter.seriesDescription = description;
      frontmatter.cover = true;
    } else {
      if (title) frontmatter.title = title;
      if (description) frontmatter.description = description;
    }
  } else {
    frontmatter.title = title || stem;
    frontmatter.description = description;
  }
  if (cameraOverride && cameraOverride !== detectedCamera) {
    frontmatter.camera = cameraOverride;
  }

  const hasContent = Object.keys(frontmatter).length > 0;
  if (hasContent) {
    await writeFile(
      sidecarPath,
      `---\n${stringifyYaml(frontmatter).trimEnd()}\n---\n`,
      "utf8"
    );
  } else {
    await rm(sidecarPath, { force: true });
  }

  // 同一目录只有一个封面：清理同目录其他 .md 里的主题字段
  if (kind === "series" && cover) {
    await clearOtherSeriesMeta(dateDir, sidecarPath);
  }

  sendJson(res, 200, {
    ok: true,
    file: path.relative(root, photoPath).replaceAll("\\", "/"),
    sidecar: hasContent
      ? path.relative(root, sidecarPath).replaceAll("\\", "/")
      : undefined,
    back: backPath
      ? path.relative(root, backPath).replaceAll("\\", "/")
      : undefined,
    originalSize: originalPhoto.byteLength,
    savedSize: photoBuffer.byteLength,
    backOriginalSize: originalBackSize,
    backSavedSize: backSize,
    series: kind === "series" && cover ? series : undefined,
    cover: kind === "series" && cover ? true : undefined,
    kind: kind || undefined,
  });
}

async function clearOtherSeriesMeta(
  dir: string,
  keepPath: string
): Promise<void> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (!entry.isFile() || !/\.md$/i.test(entry.name)) continue;
    if (path.resolve(full) === path.resolve(keepPath)) continue;
    const raw = await readFile(full, "utf8");
    const { data, body } = splitFrontmatter(raw);
    if (
      data.series === undefined &&
      data.seriesDescription === undefined &&
      data.cover === undefined
    ) {
      continue;
    }
    delete data.series;
    delete data.seriesDescription;
    delete data.cover;
    if (Object.keys(data).length === 0 && body.trim() === "") {
      await rm(full, { force: true });
      continue;
    }
    const next =
      Object.keys(data).length > 0
        ? `---\n${stringifyYaml(data).trimEnd()}\n---\n${body}`
        : body;
    await writeFile(full, next, "utf8");
  }
}

async function listGallerySeries(root: string): Promise<string[]> {
  const galleryRoot = path.join(root, "src", "content", "gallery");
  const seriesSet = new Set<string>();
  const walk = async (dir: string) => {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (/\.md$/i.test(entry.name)) {
        const parsed = splitFrontmatter(await readFile(full, "utf8")).data;
        if (typeof parsed.series === "string" && parsed.series.trim()) {
          seriesSet.add(parsed.series.trim());
        }
      }
    }
  };
  await walk(galleryRoot);
  return [...seriesSet].sort((a, b) => a.localeCompare(b));
}

type PostSummary = {
  path: string;
  title: string;
  description: string;
  category: string;
  location: string;
  tags: string[];
  date: string;
  featured: boolean;
  draft: boolean;
};

async function listPostFiles(dir: string, root: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listPostFiles(full, root)));
    } else if (/\.(md|mdx)$/i.test(entry.name) && !entry.name.startsWith("_")) {
      files.push(path.relative(root, full).replaceAll("\\", "/"));
    }
  }
  return files;
}

function summarizePost(
  absolutePath: string,
  content: string,
  postsRoot: string
): PostSummary | undefined {
  const { data } = splitFrontmatter(content);
  if (typeof data.title !== "string") return undefined;

  const rel = path.relative(postsRoot, absolutePath);
  const parts = rel.split(path.sep);
  const dirCategory = parts.length > 1 ? parts[0] : "";
  const stem = path.basename(absolutePath, path.extname(absolutePath));
  const dateMatch = NAME_DATE_RE.exec(stem);

  const pubDate = data.pubDatetime;
  const isoDate =
    toIsoDateInput(pubDate) ??
    (dateMatch
      ? `${dateMatch[1]}-${dateMatch[2].padStart(2, "0")}-${dateMatch[3].padStart(2, "0")}`
      : "");

  const tags = Array.isArray(data.tags)
    ? data.tags.map(tag => String(tag))
    : [];

  return {
    path: absolutePath,
    title: data.title,
    description: typeof data.description === "string" ? data.description : "",
    category:
      typeof data.category === "string" && data.category.trim()
        ? data.category.trim()
        : dirCategory,
    location: typeof data.location === "string" ? data.location : "",
    tags,
    date: isoDate,
    featured: data.featured === true,
    draft: data.draft === true,
  };
}

function postsRootOf(root: string): string {
  return path.join(root, "src", "content", "posts");
}

function toRelPath(root: string, absolutePath: string): string {
  return path.relative(root, absolutePath).replaceAll("\\", "/");
}

async function handlePostsList(res: ServerResponse, root: string) {
  const postsRoot = postsRootOf(root);
  const files = await listPostFiles(postsRoot, root);
  const posts: PostSummary[] = [];
  for (const rel of files) {
    const absolutePath = path.join(root, rel);
    const content = await readFile(absolutePath, "utf8");
    const summary = summarizePost(absolutePath, content, postsRoot);
    if (!summary) continue;
    posts.push({
      ...summary,
      path: path.relative(postsRoot, absolutePath).replaceAll("\\", "/"),
    });
  }
  posts.sort((a, b) => b.path.localeCompare(a.path));
  sendJson(res, 200, { ok: true, posts });
}
// API 中的文章路径统一为相对 src/content/posts 的路径

function resolvePostRel(root: string, rel: string): string {
  const postsRoot = postsRootOf(root);
  const resolved = path.resolve(postsRoot, rel);
  const relative = path.relative(postsRoot, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new AdminHttpError(400, "文章路径无效");
  }
  if (!/\.(md|mdx)$/i.test(resolved)) {
    throw new AdminHttpError(400, "仅支持 Markdown 文章");
  }
  return resolved;
}

async function handlePostGet(url: URL, res: ServerResponse, root: string) {
  const rel = url.searchParams.get("file");
  if (!rel) throw new AdminHttpError(400, "缺少文章路径");
  const absolute = resolvePostRel(root, rel);
  if (!existsSync(absolute)) throw new AdminHttpError(404, "文章不存在");

  const raw = await readFile(absolute, "utf8");
  const { data, body } = splitFrontmatter(raw);
  const postsRoot = postsRootOf(root);
  const summary = summarizePost(absolute, raw, postsRoot);
  if (!summary) throw new AdminHttpError(400, "文章格式不正确");

  sendJson(res, 200, {
    ok: true,
    ...summary,
    path: path.relative(postsRoot, absolute).replaceAll("\\", "/"),
    body,
    pubDatetime:
      data.pubDatetime instanceof Date
        ? data.pubDatetime.toISOString()
        : typeof data.pubDatetime === "string"
          ? data.pubDatetime
          : "",
  });
}

function buildPostFrontmatter(input: {
  title: string;
  description: string;
  category: string;
  location: string;
  tags: string[];
  date: string;
  featured: boolean;
  draft: boolean;
  existing?: Record<string, unknown>;
}): string {
  const data: Record<string, unknown> = { ...(input.existing ?? {}) };
  data.title = input.title;
  data.pubDatetime = `${input.date}T00:00:00+08:00`;
  data.description = input.description;
  if (input.category) data.category = input.category;
  else delete data.category;
  if (input.location) data.location = input.location;
  else delete data.location;
  if (input.tags.length > 0) data.tags = input.tags;
  else delete data.tags;
  if (input.featured) data.featured = true;
  else delete data.featured;
  if (input.draft) data.draft = true;
  else delete data.draft;

  return stringifyYaml(data).trimEnd();
}

async function handlePostSave(
  req: IncomingMessage,
  res: ServerResponse,
  root: string
) {
  const payload = await readJsonBody(req);
  const title = String(payload.title ?? "").trim();
  if (!title) throw new AdminHttpError(400, "请填写标题");

  const description = String(payload.description ?? "").trim();
  const category = String(payload.category ?? "").trim();
  const location = String(payload.location ?? "").trim();
  const dateValue = normalizeDate(String(payload.date ?? ""));
  if (!dateValue) throw new AdminHttpError(400, "请选择有效日期");
  const body = String(payload.body ?? "");
  const tags = Array.isArray(payload.tags)
    ? payload.tags.map(tag => String(tag).trim()).filter(Boolean)
    : String(payload.tags ?? "")
        .split(/[,，\s]+/)
        .map(tag => tag.trim())
        .filter(Boolean);
  const featured = payload.featured === true;
  const draft = payload.draft === true;
  const existingRel =
    typeof payload.file === "string" && payload.file ? payload.file : undefined;

  const postsRoot = postsRootOf(root);
  const categoryDir = CATEGORIES.includes(category) ? category : "";
  const targetDir = categoryDir ? path.join(postsRoot, categoryDir) : postsRoot;

  let targetPath: string;
  let existingData: Record<string, unknown> | undefined;
  let oldPath: string | undefined;

  if (existingRel) {
    oldPath = resolvePostRel(root, existingRel);
    if (!existsSync(oldPath))
      throw new AdminHttpError(404, "要编辑的文章不存在");
    existingData = splitFrontmatter(await readFile(oldPath, "utf8")).data;
    const oldStem = path.basename(oldPath, path.extname(oldPath));
    if (NAME_DATE_RE.test(oldStem)) {
      const [year, month, day] = dateValue.split("-");
      targetPath = path.join(
        targetDir,
        `${year}.${Number(month)}.${Number(day)}.md`
      );
    } else {
      targetPath = path.join(targetDir, path.basename(oldPath));
    }
  } else {
    const [year, month, day] = dateValue.split("-");
    targetPath = path.join(
      targetDir,
      `${year}.${Number(month)}.${Number(day)}.md`
    );
    if (existsSync(targetPath)) {
      throw new AdminHttpError(
        409,
        `已存在同日期文章：${toRelPath(root, targetPath)}`
      );
    }
  }

  if (
    oldPath &&
    path.resolve(targetPath) !== path.resolve(oldPath) &&
    existsSync(targetPath)
  ) {
    throw new AdminHttpError(
      409,
      `目标文章已存在：${toRelPath(root, targetPath)}`
    );
  }

  const frontmatter = buildPostFrontmatter({
    title,
    description,
    category,
    location,
    tags,
    date: dateValue,
    featured,
    draft,
    existing: existingData,
  });
  const content = `---\n${frontmatter}\n---\n\n${body.replace(/^\n+/, "")}\n`;
  await mkdir(path.dirname(targetPath), { recursive: true });
  await writeFile(targetPath, content, "utf8");
  if (oldPath && path.resolve(targetPath) !== path.resolve(oldPath)) {
    await rm(oldPath, { force: true });
  }

  sendJson(res, 200, {
    ok: true,
    file: path.relative(postsRoot, targetPath).replaceAll("\\", "/"),
    created: !existingRel,
  });
}

async function handleRequest(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  root: string
) {
  const pathname = url.pathname;
  const method = req.method ?? "GET";

  if (
    (pathname === "/gallery/admin" || pathname === "/gallery/admin/") &&
    method === "GET"
  ) {
    res.statusCode = 302;
    res.setHeader("location", "/admin");
    return res.end();
  }
  if ((pathname === "/admin" || pathname === "/admin/") && method === "GET") {
    const html = await readFile(path.join(root, "src/admin/ui.html"), "utf8");
    res.statusCode = 200;
    res.setHeader("content-type", "text/html; charset=utf-8");
    return res.end(html);
  }
  if (pathname === "/__admin/gallery/inspect" && method === "POST") {
    return handleGalleryInspect(req, pathname, res);
  }
  if (pathname === "/__admin/gallery/save" && method === "POST") {
    return handleGallerySave(req, pathname, res, root);
  }
  if (pathname === "/__admin/gallery/series" && method === "GET") {
    sendJson(res, 200, { ok: true, series: await listGallerySeries(root) });
    return;
  }
  if (pathname === "/__admin/posts" && method === "GET") {
    return handlePostsList(res, root);
  }
  if (pathname === "/__admin/posts/get" && method === "GET") {
    return handlePostGet(url, res, root);
  }
  if (pathname === "/__admin/posts/save" && method === "POST") {
    return handlePostSave(req, res, root);
  }

  throw new AdminHttpError(404, "接口不存在");
}

export function devAdminPlugin(): Plugin {
  return {
    name: "york-dev-admin",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        const isAdminPage = [
          "/admin",
          "/admin/",
          "/gallery/admin",
          "/gallery/admin/",
        ].includes(url.pathname);
        if (!isAdminPage && !url.pathname.startsWith("/__admin/"))
          return next();

        handleRequest(req, res, url, server.config.root).catch(error => {
          const status = error instanceof AdminHttpError ? error.status : 500;
          const message =
            error instanceof Error ? error.message : "服务器内部错误";
          if (!res.headersSent) sendJson(res, status, { error: message });
          else res.end();
        });
      });
    },
  };
}
