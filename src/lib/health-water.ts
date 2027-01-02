// Exact hydration ledger with backwards compatibility with the old glass counter.
// All history is read from persisted days; no fabricated samples or implicit migration writes.
export const WATER_GOAL_ML = 2000;
export const LEGACY_GLASS_ML = 250;
export type HealthStorage = Pick<Storage, "getItem" | "setItem" | "key" | "length">;
export type HealthPeriod = "day" | "week" | "month" | "year" | "all";
export type WaterEntry = { id: string; ml: number; time?: string; source: "portion" | "legacy" | "adjustment" };
export type WaterDay = { date: string; entries: WaterEntry[]; totalMl: number; recorded: boolean };
type WaterLedger = { version: 1; entries: WaterEntry[]; legacyGlasses: number };
const LEDGER_PREFIX = "health-water-";
const LEGACY_PREFIX = "agua-";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const sum = (entries: WaterEntry[]) => entries.reduce((a, b) => a + b.ml, 0);
function legacyValue(raw: string | null): number {
  const n = Number(raw);
  return raw !== null && Number.isInteger(n) && n >= 0 ? n : 0;
}
function browserStorage(): HealthStorage | undefined { return typeof window !== "undefined" ? window.localStorage : undefined; }

export function readWaterDay(date: string, storage = browserStorage()): WaterDay {
  const result = (entries: WaterEntry[], recorded: boolean) => ({date, entries, totalMl: Math.max(0, sum(entries)), recorded});
  if (!storage || !DATE_RE.test(date)) return result([], false);
  try {
    const rawLegacy = storage.getItem(LEGACY_PREFIX + date);
    const glasses = legacyValue(rawLegacy);
    const rawLedger = storage.getItem(LEDGER_PREFIX + date);
    let ledger: WaterLedger | null = null;
    if (rawLedger) {
      try {
        const p = JSON.parse(rawLedger);
        if (p.version === 1 && Number.isInteger(p.legacyGlasses) && p.legacyGlasses >= 0 && Array.isArray(p.entries) &&
            p.entries.every((e: WaterEntry) => typeof e.id === "string" && Number.isInteger(e.ml) && e.ml !== 0 && ["portion", "legacy", "adjustment"].includes(e.source)) &&
            sum(p.entries) >= 0) ledger = p;
      } catch { /* preserve old ledger string, fall back to old counter */ }
    }
    if (!ledger) return result(glasses ? [{id:"legacy-" + date,ml: glasses * LEGACY_GLASS_ML,source:"legacy"}] : [], rawLegacy !== null);
    // If the old homepage changes its count, import only the difference, not the old total again.
    const delta = rawLegacy === null ? 0 : (glasses - ledger.legacyGlasses) * LEGACY_GLASS_ML;
    const adjustment = Math.max(-sum(ledger.entries), delta);
    return result(adjustment ? [...ledger.entries, {id:"legacy-change-" + date + "-" + glasses,ml:adjustment,source:"adjustment"}] : ledger.entries, true);
  } catch { return result([], false); }
}
export function writeWaterDay(day: WaterDay, storage = browserStorage(), notify=true): boolean {
  if (!storage || !DATE_RE.test(day.date) || sum(day.entries) < 0) return false;
  try {
    const legacyGlasses = Math.floor(sum(day.entries) / LEGACY_GLASS_ML);
    // Legacy current total remains available for the old dashboard.
    storage.setItem(LEGACY_PREFIX + day.date, String(legacyGlasses));
    storage.setItem(LEDGER_PREFIX + day.date, JSON.stringify({version:1, entries:day.entries,legacyGlasses}));
    if (notify && typeof window !== "undefined") window.dispatchEvent(new CustomEvent("health-data-change", {detail: {area:"water",date:day.date}}));
    return true;
  } catch { return false; }
}
export function addWaterPortion(day: WaterDay, ml: number, time = new Date().toISOString()): WaterDay {
  if (!Number.isInteger(ml) || ml <= 0 || ml > 5000) return day;
  const newEntry: WaterEntry = {id:typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : time+"-"+Math.random(), ml, time, source:"portion"};
  return {...day, recorded:true, totalMl:day.totalMl+ml, entries:[...day.entries,newEntry]};
}
export function adjustWaterPortion(day: WaterDay, id: string): WaterDay {
  const entry = day.entries.find(e => e.id === id);
  if (!entry) return day;
  const updated = day.entries.filter(e=>e.id!==id);
  // A legacy adjustment may have already removed some of the earlier amount.
  if (sum(updated) < 0) return day;
  return {...day, entries:updated, totalMl:sum(updated), recorded:true};
}
export function dateISO(d: Date) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
export function shiftHealthDate(date: string, days: number) {
  const d = new Date(date + "T12:00:00"); d.setDate(d.getDate()+days); return dateISO(d);
}
export function healthDates(period: HealthPeriod, end: string, earliest?: string): string[] {
  const d = new Date(end+"T12:00:00");
  const start = period === "day" ? end : period === "week" ? shiftHealthDate(end,-6) : period === "month" ? shiftHealthDate(end,-29) :
    period === "year" ? (()=>{const p=new Date(d);p.setFullYear(p.getFullYear()-1);p.setDate(p.getDate()+1);return dateISO(p)})() : earliest && earliest<end ? earliest : end;
  const dates:string[]=[];
  // Maximum 50 years protects parsing malformed data, preserving every actual day in a reasonable span.
  for(let cursor=start; cursor<=end && dates.length<18300; cursor=shiftHealthDate(cursor,1)) dates.push(cursor);
  return dates;
}
export function storedHealthDates(prefixes: string[], storage=browserStorage()): string[] {
  if(!storage)return [];
  const dates=new Set<string>();
  try { for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key)continue;for(const p of prefixes) if(key.startsWith(p)&&DATE_RE.test(key.slice(p.length)))dates.add(key.slice(p.length));} } catch { /* unavailable */ }
  return [...dates].sort();
}
