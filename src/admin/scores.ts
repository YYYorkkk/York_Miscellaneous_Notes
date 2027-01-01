import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { importer } from "@coderline/alphatab";
import {
  checkGuitarPro,
  scoreExtension,
  scoreInfo,
  scoreLimit,
  type ScoreEntry,
} from "../utils/scores";

function folder(root: string) {
  return path.join(root, "src/content/scores");
}

export async function listScores(root: string): Promise<ScoreEntry[]> {
  const dir = folder(root);
  await mkdir(dir, { recursive: true });
  const files = (await readdir(dir)).filter(f => f.endsWith(".json"));
  const entries = await Promise.all(
    files.map(
      async file =>
        JSON.parse(await readFile(path.join(dir, file), "utf8")) as ScoreEntry
    )
  );
  return entries.sort((a, b) => b.date.localeCompare(a.date));
}

export async function saveScore(root: string, form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size || file.size > scoreLimit) {
    throw new Error("请选择不超过 20 MB 的 Guitar Pro 文件。");
  }
  const ext = path.extname(file.name).toLowerCase();
  if (!scoreExtension.test(ext)) throw new Error("不支持此文件扩展名。");
  const data = new Uint8Array(await file.arrayBuffer());
  checkGuitarPro(data);
  const score = importer.ScoreLoader.loadScoreFromBytes(data);
  const field = (key: string) => String(form.get(key) ?? "").trim();
  const title = field("title");
  const date = field("date");
  if (
    !title ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date))
  ) {
    throw new Error("请填写曲名和制谱日期。");
  }
  const track = Number(field("track"));
  const id = randomUUID();
  const entry: ScoreEntry = {
    id,
    ext,
    title,
    date,
    track,
    artist: field("artist"),
    arranger: field("arranger"),
    note: field("note"),
    ...scoreInfo(score, track),
  };
  const dir = folder(root);
  await mkdir(dir, { recursive: true });
  const source = path.join(dir, id + ext);
  await writeFile(source, data, { flag: "wx" });
  try {
    await writeFile(
      path.join(dir, id + ".json"),
      JSON.stringify(entry, null, 2) + "\n",
      { flag: "wx" }
    );
  } catch (e) {
    await unlink(source);
    throw e;
  }
  return entry;
}

export async function removeScore(root: string, id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error("乐谱编号无效。");
  const entry = (await listScores(root)).find(item => item.id === id);
  if (!entry || !scoreExtension.test(entry.ext))
    throw new Error("找不到对应的乐谱。");
  const base = path.join(folder(root), id);
  await unlink(base + entry.ext);
  await unlink(base + ".json");
}
