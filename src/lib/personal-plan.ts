export type MonthPlan = { title: string; steps: string[]; target: number };
export type HabitPlan = { id: string; title: string; days: number[]; startsOn?: string; endsOn?: string };
export type PersonalPlan = {
  version: 1;
  year: number;
  target: number;
  months: MonthPlan[];
  routines: HabitPlan[];
  profit: Record<string, number>;
  checks: Record<string, string>;
  overrides: Record<string, { title?: string; hidden?: boolean }>;
  extras: { id: string; date: string; title: string }[];
};
export type PlanTask = { id: string; date: string; title: string; kind: "routine" | "week" | "extra"; done: boolean };

export function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}
export function todayKey(): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (name: string) => parts.find(p => p.type === name)?.value;
  return part("year") + "-" + part("month") + "-" + part("day");
}
export function addDays(key: string, n: number): string {
  const d = new Date(key + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return dateKey(d);
}
export function validDate(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const d = new Date(key + "T12:00:00Z");
  return Number.isFinite(d.getTime()) && dateKey(d) === key;
}
export function monthBounds(year: number, month: number): [string, string] {
  return [dateKey(new Date(Date.UTC(year, month, 1, 12))), dateKey(new Date(Date.UTC(year, month + 1, 0, 12)))];
}
export function monthWeeks(year: number, month: number): { start: string; end: string; id: string }[] {
  const [first, last] = monthBounds(year, month);
  const weeks: { start: string; end: string; id: string }[] = [];
  let start = first;
  while (start <= last) {
    const weekday = new Date(start + "T12:00:00Z").getUTCDay();
    const end = [addDays(start, (7 - weekday) % 7), last].sort()[0];
    weeks.push({ start, end, id: first.slice(0, 7) + ":" + weeks.length });
    start = addDays(end, 1);
  }
  return weeks;
}
export function tasksForMonth(plan: PersonalPlan, month: number): PlanTask[] {
  const [first, last] = monthBounds(plan.year, month);
  const tasks: Omit<PlanTask, "done">[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const weekday = new Date(d + "T12:00:00Z").getUTCDay();
    for (const habit of plan.routines) {
      if (habit.days.includes(weekday) && (!habit.startsOn || d >= habit.startsOn) && (!habit.endsOn || d <= habit.endsOn))
        tasks.push({ id: "r:" + habit.id + ":" + d, date: d, title: habit.title, kind: "routine" });
    }
  }
  const weeks = monthWeeks(plan.year, month);
  const steps = plan.months[month].steps;
  weeks.forEach((week, i) => {
    const step = steps[Math.min(steps.length - 1, Math.floor(i * steps.length / weeks.length))];
    if (step) tasks.push({ id: "w:" + week.id, date: week.start, title: step, kind: "week" });
  });
  for (const extra of plan.extras) {
    if (extra.date >= first && extra.date <= last) tasks.push({ id: "e:" + extra.id, date: extra.date, title: extra.title, kind: "extra" });
  }
  return tasks.flatMap(task => {
    const edit = plan.overrides[task.id];
    return edit?.hidden ? [] : [{ ...task, title: edit?.title || task.title, done: Boolean(plan.checks[task.id]) }];
  }).sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}
export function tasksForDate(plan: PersonalPlan, date: string): PlanTask[] {
  if (!validDate(date) || Number(date.slice(0, 4)) !== plan.year) return [];
  return tasksForMonth(plan, Number(date.slice(5, 7)) - 1).filter(t => t.date === date);
}
export function activeHabit(habit: HabitPlan, date: string): boolean {
  return (!habit.startsOn || habit.startsOn <= date) && (!habit.endsOn || habit.endsOn >= date);
}
// Preserve earlier schedules when a recurring habit changes.
export function reviseHabits(plan: PersonalPlan, edited: HabitPlan[], date: string, newId: () => string): PersonalPlan {
  const previous = addDays(date, -1);
  const routines: HabitPlan[] = [];
  for (const old of plan.routines) {
    if (!activeHabit(old, date)) { routines.push(old); continue; }
    const next = edited.find(h => h.id === old.id);
    const unchanged = next && old.title === next.title && [...old.days].sort().join() === [...next.days].sort().join();
    if (unchanged) { routines.push(old); continue; }
    if (!old.startsOn || old.startsOn < date) routines.push({ ...old, endsOn: previous });
    if (next) routines.push({ ...next, id: newId(), startsOn: date, endsOn: undefined });
  }
  for (const next of edited) {
    if (!plan.routines.some(h => h.id === next.id)) routines.push({ ...next, startsOn: date });
  }
  return { ...plan, routines };
}
export function emptyPlan(year: number): PersonalPlan {
  return {
    version: 1, year, target: 0, profit: {}, checks: {}, overrides: {}, extras: [],
    months: Array.from({ length: 12 }, () => ({ title: "", steps: [], target: 0 })),
    routines: [],
  };
}
