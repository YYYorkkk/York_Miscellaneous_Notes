import type { AlphaTabApi, model } from "@coderline/alphatab";
import {
  checkGuitarPro,
  defaultTrack,
  scoreExtension,
  scoreInfo,
  scoreLimit,
  type ScoreEntry,
} from "../utils/scores";
import { previewScore, readScore } from "../scripts/scorePreview";

const form = document.querySelector<HTMLFormElement>("#score-form")!;
const pick = document.querySelector<HTMLInputElement>("#score-file")!;
const drop = document.getElementById("score-drop")!;
const fileName = document.getElementById("score-filename")!;
const status = document.getElementById("score-status")!;
const save = document.querySelector<HTMLButtonElement>("#score-save")!;
const list = document.getElementById("score-list")!;
const host = document.getElementById("score-preview")!;
const info = document.getElementById("score-info")!;
const initial = { name: fileName.textContent, info: info.textContent };
const field = (name: string) =>
  form.elements.namedItem(name) as HTMLInputElement;
const track = form.querySelector("select")!;
let source: File | undefined;
let score: model.Score | undefined;
let api: AlphaTabApi | undefined;

function message(text: string, error = false) {
  status.className = error ? "status err" : "status ok";
  status.textContent = text;
}

function reset() {
  source = score = undefined;
  api?.destroy();
  api = undefined;
  host.replaceChildren();
  form.reset();
  track.replaceChildren();
  fileName.textContent = initial.name;
  info.textContent = initial.info;
  save.disabled = true;
}

async function render() {
  if (!score) return;
  const index = Number(track.value);
  const meta = scoreInfo(score, index);
  info.textContent = [
    meta.tempo + " BPM",
    meta.key + " 调",
    "Capo " + meta.capo,
    meta.bars + " 小节",
  ].join("   ·   ");
  api?.destroy();
  host.replaceChildren();
  api = await previewScore(host, score, index);
}

async function selectFile(file?: File) {
  if (!file || form.inert) return;
  reset();
  form.inert = true;
  message("正在读取乐谱…");
  try {
    if (
      !scoreExtension.test(file.name.slice(file.name.lastIndexOf("."))) ||
      !file.size ||
      file.size > scoreLimit
    )
      throw new Error("请选择 20 MB 以内的 Guitar Pro 乐谱。");
    const data = new Uint8Array(await file.arrayBuffer());
    checkGuitarPro(data);
    score = await readScore(data);
    source = file;
    fileName.textContent = file.name;
    field("title").value =
      score.title.trim() || file.name.replace(/\.[^.]+$/, "");
    field("artist").value = score.artist || score.music;
    field("arranger").value = score.tab;
    const date = new Date(file.lastModified || Date.now());
    field("date").value = new Date(
      date.getTime() - date.getTimezoneOffset() * 60000
    )
      .toISOString()
      .slice(0, 10);
    score.tracks.forEach((t, i) =>
      track.add(new Option(i + 1 + " · " + (t.name || "音轨"), String(i)))
    );
    track.value = String(defaultTrack(score));
    await render();
    save.disabled = false;
    message("已读取乐谱。日期取自文件修改时间，可以直接调整。");
  } catch (err) {
    reset();
    message(
      "读取失败，请检查文件是否完整。" +
        (err instanceof Error ? err.message : ""),
      true
    );
  } finally {
    form.inert = false;
  }
}
pick.onchange = () => void selectFile(pick.files?.[0]);
drop.ondragover = e => {
  e.preventDefault();
  drop.classList.add("dragover");
};
drop.ondragleave = () => drop.classList.remove("dragover");
drop.ondrop = e => {
  e.preventDefault();
  drop.classList.remove("dragover");
  void selectFile(e.dataTransfer?.files[0]);
};
track.onchange = () =>
  void render().catch(() => message("无法预览此音轨，请换一条音轨。", true));

async function request(path = "", init?: RequestInit) {
  const res = await fetch("/__admin/scores" + path, init);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "操作失败");
  return data;
}

async function refresh() {
  try {
    const entries: ScoreEntry[] = (await request()).scores;
    list.replaceChildren();
    if (!entries.length) list.textContent = "还没有保存乐谱。";
    for (const item of entries) {
      const row = document.createElement("div");
      row.className = "visited-item";
      const link = document.createElement("a");
      link.href = "/scores#score-" + item.id;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = item.title + " · " + item.date;
      const remove = document.createElement("button");
      remove.className = "visited-remove";
      remove.textContent = "移除";
      remove.onclick = async () => {
        if (!confirm("确定移除《" + item.title + "》及站内保存的源文件吗？"))
          return;
        remove.disabled = true;
        try {
          await request("/remove", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: item.id }),
          });
          await refresh();
          message("已移除《" + item.title + "》。");
        } catch (e) {
          remove.disabled = false;
          message(String(e), true);
        }
      };
      row.append(link, remove);
      list.append(row);
    }
  } catch (e) {
    list.textContent = "读取列表失败。" + String(e);
  }
}
form.onsubmit = async e => {
  e.preventDefault();
  if (!source || form.inert || save.disabled) return;
  const data = new FormData(form);
  data.set("file", source);
  form.inert = true;
  message("正在保存…");
  try {
    const { entry } = await request("/save", { method: "POST", body: data });
    reset();
    message("已保存《" + entry.title + "》。点击右侧曲名查看。");
    await refresh();
  } catch (e) {
    message(String(e), true);
  } finally {
    form.inert = false;
  }
};
window.addEventListener("admin-tab-change", e => {
  if ((e as CustomEvent).detail === "scores") void refresh();
});
if (!document.getElementById("panel-scores")!.classList.contains("hidden"))
  void refresh();
