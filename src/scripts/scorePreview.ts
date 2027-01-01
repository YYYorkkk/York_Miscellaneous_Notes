import type { model } from "@coderline/alphatab";

export const fontDirectory = "/_alphatab/font/";

export async function readScore(bytes: Uint8Array) {
  const { importer } = await import("@coderline/alphatab");
  return importer.ScoreLoader.loadScoreFromBytes(bytes);
}

export async function previewScore(
  host: HTMLElement,
  score: model.Score,
  track: number
) {
  const { AlphaTabApi, NotationElement: E } =
    await import("@coderline/alphatab");
  const hidden = [
    E.ScoreTitle,
    E.ScoreSubTitle,
    E.ScoreArtist,
    E.ScoreAlbum,
    E.ScoreWords,
    E.ScoreMusic,
    E.ScoreWordsAndMusic,
    E.ScoreCopyright,
    E.GuitarTuning,
    E.TrackNames,
    E.ChordDiagrams,
  ];
  const tab =
    score.tracks[track].staves[0].isStringed &&
    !score.tracks[track].isPercussion;
  const count = host.clientWidth < 490 ? 2 : 3;
  const api = new AlphaTabApi(host, {
    core: { fontDirectory, useWorkers: false, enableLazyLoading: false },
    display: {
      staveProfile: tab ? "Tab" : "Score",
      scale: 0.85,
      barCount: count,
      barsPerRow: count,
      lastSystemFillThreshold: 0,
      padding: [8, 12, 8, 12],
    },
    notation: { elements: new Map(hidden.map(element => [element, false])) },
  });
  api.renderScore(score, [track]);
  return api;
}
