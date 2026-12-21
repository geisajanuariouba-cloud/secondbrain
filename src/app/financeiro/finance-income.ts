import type { Transaction } from "@/lib/data";

export function estimateMonthlyIncome(transactions: Transaction[], today: string) {
  const [year, month] = today.split("-").map(Number);
  const months = new Map<string, number>();
  for (let offset = 1; offset <= 3; offset++) {
    const date = new Date(year, month - 1 - offset, 1, 12);
    months.set(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`, 0);
  }
  for (const tx of transactions) {
    if (tx.pending || tx.type !== "Receita" || !Number.isFinite(tx.value) || tx.value <= 0) continue;
    const key = tx.date.slice(0, 7);
    if (months.has(key)) months.set(key, months.get(key)! + tx.value);
  }
  const recorded = [...months.values()].filter(value => value > 0);
  if (!recorded.length) return null;
  return { value: recorded.reduce((total, value) => total + value, 0) / recorded.length, months: recorded.length };
}
