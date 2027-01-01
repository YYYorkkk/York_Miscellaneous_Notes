import type { FootprintCity, Visit } from "../data/footprints";

export type VisitMode = "first" | "count";

// 保留同年记录的录入顺序，不修改原始数据。
export function visitsOf(city: FootprintCity): Visit[] {
  const visits =
    city.visits ?? (city.visitYear ? [{ year: city.visitYear }] : []);
  return [...visits].sort((a, b) => a.year - b.year);
}

export function visitLabel(city: FootprintCity) {
  const visits = visitsOf(city);
  if (!visits.length) return "已到访 · 暂无详细记录";
  return `初次到访 ${visits[0].year} 年 · 共 ${visits.length} 次`;
}

export function visitValue(city: FootprintCity, mode: VisitMode) {
  const visits = visitsOf(city);
  if (!visits.length) return undefined;
  return mode === "count" ? visits.length : visits[0].year;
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
