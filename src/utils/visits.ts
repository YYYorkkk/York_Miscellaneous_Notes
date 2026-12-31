import type { FootprintCity, Visit } from "../data/footprints";

export type VisitMode = "first" | "latest" | "count";

// 保留同年记录的录入顺序，不修改原始数据。
export function visitsOf(city: FootprintCity): Visit[] {
  const visits =
    city.visits ?? (city.visitYear ? [{ year: city.visitYear }] : []);
  return [...visits].sort((a, b) => a.year - b.year);
}

export function visitLabel(city: FootprintCity) {
  const visits = visitsOf(city);
  if (!visits.length) return "已到访 · 年份未填";
  if (visits.length === 1) return `1 次 · ${visits[0].year} 年`;
  return `${visits.length} 次 · 首次 ${visits[0].year} 年 · 最近 ${visits.at(-1)!.year} 年`;
}

export function visitValue(city: FootprintCity, mode: VisitMode) {
  const visits = visitsOf(city);
  if (!visits.length) return undefined;
  if (mode === "count") return visits.length;
  return mode === "first" ? visits[0].year : visits.at(-1)!.year;
}

export function visitsThrough<T extends FootprintCity>(
  cities: T[],
  year?: number
): T[] {
  if (year === undefined) return cities;
  return cities.flatMap(city => {
    const visits = visitsOf(city).filter(visit => visit.year <= year);
    return visits.length ? [{ ...city, visits }] : [];
  });
}
