export type TransactionPeriod = "today" | "week" | "month" | "quarter" | "semester" | "year" | "custom";
export type TransactionRange = { start: string; end: string };

const two = (n: number) => String(n).padStart(2, "0");
function dayKey(d: Date, utc: boolean) {
  const year = utc ? d.getUTCFullYear() : d.getFullYear();
  const month = utc ? d.getUTCMonth() : d.getMonth();
  const day = utc ? d.getUTCDate() : d.getDate();
  return `${year}-${two(month + 1)}-${two(day)}`;
}
function parseDay(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && dayKey(d, true) === value ? d : null;
}

export function transactionDateKey(value: string): string | null {
  if (parseDay(value)) return value;
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return null;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? dayKey(d, false) : null;
}

export function transactionRange(period: TransactionPeriod, today: string, custom: TransactionRange): TransactionRange | null {
  if (period === "custom") return parseDay(custom.start) && parseDay(custom.end) && custom.start <= custom.end ? custom : null;
  const end = parseDay(today);
  if (!end) return null;
  if (period === "today") return { start: today, end: today };
  if (period === "week") {
    end.setUTCDate(end.getUTCDate() - 6);
    return { start: dayKey(end, true), end: today };
  }
  const months = { month: 1, quarter: 3, semester: 6, year: 12 }[period];
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() - months);
  const lastDay = new Date(end);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1);
  lastDay.setUTCDate(0);
  end.setUTCDate(Math.min(day, lastDay.getUTCDate()));
  return { start: dayKey(end, true), end: today };
}
