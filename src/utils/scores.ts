import type { model } from "@coderline/alphatab";

export type ScoreEntry = {
  id: string;
  ext: string;
  title: string;
  artist: string;
  arranger: string;
  date: string;
  note: string;
  track: number;
  tempo: number;
  bars: number;
  key: string;
  capo: number;
};

export const scoreLimit = 20 * 1024 * 1024;
export const scoreExtension = /^\.(gp|gpx|gp[345])$/i;

export function defaultTrack(score: model.Score) {
  const index = score.tracks.findIndex(
    t => !t.isPercussion && t.staves[0]?.isStringed
  );
  return Math.max(0, index);
}

export function scoreInfo(score: model.Score, index: number) {
  const staff = score.tracks[index]?.staves[0];
  const bar = staff?.bars[0];
  if (!bar || !score.masterBars.length)
    throw new Error("这条音轨没有可显示的小节。");
  const keys =
    bar.keySignatureType === 1
      ? "A♭m E♭m B♭m Fm Cm Gm Dm Am Em Bm F♯m C♯m G♯m D♯m A♯m"
      : "C♭ G♭ D♭ A♭ E♭ B♭ F C G D A E B F♯ C♯";
  return {
    tempo: Math.round(score.tempo),
    bars: score.masterBars.length,
    key: keys.split(" ")[bar.keySignature + 7] ?? "",
    capo: staff.capo,
  };
}

export function checkGuitarPro(data: Uint8Array) {
  const header = new TextDecoder().decode(data.subarray(0, 28));
  if (!/^(PK\x03\x04|BCF[ZS]|.FICHIER GUITAR PRO)/.test(header)) {
    throw new Error("未识别到 Guitar Pro 文件，请检查文件格式。");
  }
}
