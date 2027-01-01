import type { AlphaTabApi, model } from "@coderline/alphatab";
import { fontDirectory, previewScore, readScore } from "./scorePreview";

function clock(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function initScores() {
  const dialog = document.querySelector<HTMLDialogElement>("#score-reader");
  if (!dialog) return;
  const sheet = document.getElementById("reader-sheet")!;
  const scroll = document.getElementById("reader-scroll")!;
  const title = document.getElementById("reader-title")!;
  const status = document.getElementById("reader-status")!;
  const play = dialog.querySelector<HTMLButtonElement>("#reader-play")!;
  const stop = dialog.querySelector<HTMLButtonElement>("#reader-stop")!;
  const track = dialog.querySelector<HTMLSelectElement>("#reader-track")!;
  const speed = dialog.querySelector<HTMLSelectElement>("#reader-speed")!;
  const volume = dialog.querySelector<HTMLInputElement>("#reader-volume")!;
  const volumeValue = document.getElementById("reader-volume-value")!;
  const elapsed = document.getElementById("reader-clock")!;
  const controller = new AbortController();
  const previews: AlphaTabApi[] = [];
  let player: AlphaTabApi | undefined;
  let session = 0;

  function applyVolume() {
    const label = volume.value + "%";
    volumeValue.textContent = label;
    volume.setAttribute("aria-valuetext", label);
    if (!player?.score) return;
    // alphaTab 的主增益上限为 3，超过的部分由所有音轨等比例分担。
    const gain = volume.valueAsNumber / 100;
    const masterLimit = 3;
    player.masterVolume = Math.min(gain, masterLimit);
    player.changeTrackVolume(
      player.score.tracks,
      Math.max(1, gain / masterLimit)
    );
  }
  volume.oninput = applyVolume;
  applyVolume();

  function close() {
    session++;
    player?.destroy();
    player = undefined;
    sheet.replaceChildren();
  }
  dialog.onclose = close;
  dialog.querySelector<HTMLButtonElement>("#reader-close")!.onclick = () =>
    dialog.close();
  play.onclick = () => player?.playPause();
  stop.onclick = () => player?.stop();
  speed.onchange = () => {
    if (player) player.playbackSpeed = Number(speed.value);
  };
  track.onchange = () => {
    const selected = player?.score?.tracks[Number(track.value)];
    if (selected) player?.renderTracks([selected]);
  };

  const open = async (
    piece: HTMLElement,
    load: () => Promise<model.Score>,
    autoplay: boolean
  ) => {
    const current = ++session;
    const index = Number(piece.dataset.track);
    title.textContent = piece.querySelector("h2")!.textContent;
    play.disabled = stop.disabled = true;
    play.textContent = "播放";
    speed.value = "1";
    track.replaceChildren();
    elapsed.textContent = "0:00";
    status.textContent = "正在排版…";
    dialog.showModal();
    scroll.scrollTop = 0;
    try {
      const [score, at] = await Promise.all([
        load(),
        import("@coderline/alphatab"),
      ]);
      if (current !== session) return;
      score.tracks.forEach((t, i) =>
        track.add(new Option(i + 1 + " · " + (t.name || "音轨"), String(i)))
      );
      track.value = String(index);
      const api = new at.AlphaTabApi(sheet, {
        core: { fontDirectory },
        display: {
          scale: sheet.clientWidth < 550 ? 0.85 : 1,
          padding: [14, 16, 14, 35],
        },
        player: {
          playerMode: at.PlayerMode.EnabledSynthesizer,
          soundFont: "/_alphatab/soundfont/default.sf3",
          enableCursor: true,
          enableElementHighlighting: true,
          scrollElement: scroll,
          scrollMode: at.ScrollMode.OffScreen,
        },
      });
      player = api;
      api.error.on(() => {
        status.textContent = "载入遇到问题，请重试或下载源文件。";
      });
      api.renderFinished.on(() => {
        if (status.textContent === "正在排版…") status.textContent = "";
      });
      api.playerReady.on(() => {
        if (current !== session) return;
        applyVolume();
        play.disabled = stop.disabled = false;
        api.playbackSpeed = Number(speed.value);
        if (autoplay) {
          autoplay = false;
          api.play();
        }
      });
      api.playerStateChanged.on(e => {
        play.textContent =
          e.state === at.synth.PlayerState.Playing ? "暂停" : "播放";
      });
      api.playerPositionChanged.on(e => {
        elapsed.textContent = clock(e.currentTime) + " / " + clock(e.endTime);
      });
      api.renderScore(score, [index]);
    } catch {
      if (current === session)
        status.textContent = "乐谱打开失败，请稍后重试或下载源文件。";
    }
  };

  const observer = new IntersectionObserver(
    entries => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          const piece = entry.target as HTMLElement;
          const cover = piece.querySelector<HTMLElement>(".tab-preview")!;
          const hint = piece.querySelector<HTMLElement>(".preview-loading")!;
          const load = loaders.get(piece)!;
          void load()
            .then(async score => {
              if (controller.signal.aborted) return;
              const api = await previewScore(
                cover,
                score,
                Number(piece.dataset.track)
              );
              if (controller.signal.aborted) {
                api.destroy();
                return;
              }
              previews.push(api);
              hint.hidden = true;
            })
            .catch(() => {
              hint.textContent = "预览暂不可用，点击查看完整乐谱。";
            });
        }
    },
    { rootMargin: "180px" }
  );
  const loaders = new WeakMap<HTMLElement, () => Promise<model.Score>>();
  document.querySelectorAll<HTMLElement>(".piece[data-src]").forEach(piece => {
    let pending: Promise<model.Score> | undefined;
    const load = () =>
      (pending ??= fetch(piece.dataset.src!, { signal: controller.signal })
        .then(async res => {
          if (!res.ok) throw new Error("读取文件失败");
          return readScore(new Uint8Array(await res.arrayBuffer()));
        })
        .catch(e => {
          pending = undefined;
          throw e;
        }));
    loaders.set(piece, load);
    observer.observe(piece);
    piece.querySelectorAll("button").forEach(button => {
      button.onclick = () =>
        void open(piece, load, button.classList.contains("listen"));
    });
  });
  document.addEventListener(
    "astro:before-swap",
    () => {
      controller.abort();
      observer.disconnect();
      close();
      previews.forEach(api => api.destroy());
    },
    { once: true }
  );
}
