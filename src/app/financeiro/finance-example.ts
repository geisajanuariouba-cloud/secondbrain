import { todayLocalISO } from "@/lib/date-utils";
import type { BankAccount, Transaction } from "@/lib/data";

export const EXAMPLE_INCOME = 8250;

export const EXAMPLE_ACCOUNTS: BankAccount[] = [
  { id: "demo-main", name: "Conta do dia a dia", bank: "Conta principal", type: "Corrente", balance: 6940.70, color: "var(--c-amber)", emoji: "💳" },
  { id: "demo-reserve", name: "Reserva de emergência", bank: "Reserva", type: "Poupança", balance: 4160, color: "var(--c-green)", emoji: "🛟" },
  { id: "demo-travel", name: "Viagem e lazer", bank: "Conta de viagem", type: "Digital", balance: 1750.30, color: "var(--c-blue)", emoji: "✈️" },
];

const expenses = [
  ["Aluguel", "Moradia", 1780, 5, "Gasto fixo"],
  ["Mercado", "Alimentação", 410.70, 6, "Gasto variável"],
  ["Internet e celular", "Assinaturas", 145, 7, "Gasto fixo"],
  ["Aula de inglês", "Estudos", 325, 8, "Gasto fixo"],
  ["Transporte", "Transporte", 195.25, 10, "Gasto variável"],
  ["Academia", "Saúde & Beleza", 129.90, 12, "Gasto fixo"],
  ["Almoço fora", "Alimentação", 154, 13, "Gasto variável"],
  ["Cinema", "Lazer", 75, 14, "Gasto variável"],
  ["Cuidados pessoais", "Saúde & Beleza", 180, 16, "Gasto variável"],
  ["Energia e água", "Moradia", 260.45, 18, "Gasto fixo"],
  ["Mercado", "Alimentação", 295.66, 21, "Gasto variável"],
  ["Livros", "Estudos", 112.30, 22, "Gasto variável"],
  ["Presentes", "Outros", 289.40, 24, "Gasto variável"],
  ["Restaurante", "Lazer", 198.90, 26, "Gasto variável"],
  ["Transferência para reserva", "Reserva", 1450, 27, "Reserva"],
] as const;

export function exampleTransactions(): Transaction[] {
  const today = todayLocalISO();
  const [year, month, day] = today.split("-").map(Number);
  const out: Transaction[] = [];
  for (let offset = 11; offset >= 0; offset--) {
    const date = new Date(year, month - 1 - offset, 1, 12);
    const prefix = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2,"0")}`;
    const add = (dayOfMonth: number, name: string, value: number, type: Transaction["type"], category?: string, account = "demo-main") => {
      const when = `${prefix}-${String(dayOfMonth).padStart(2,"0")}`;
      if (when <= today) out.push({ id: `example-${out.length}`, name, value: Math.round(value * 100) / 100, type, category, date: when, account });
    };
    add(2, "Pagamento mensal", EXAMPLE_INCOME + (offset % 4) * 120, "Receita");
    add(15, "Projeto freelance", 600 + (offset % 5) * 135, "Receita");
    expenses.forEach(([name, category, value, when, type], i) => {
      add(when, name, value * (0.9 + ((offset + i * 2) % 5) * 0.07), type, category, category === "Reserva" ? "demo-reserve" : "demo-main");
    });
  }
  // Keep the recent activity populated even at the start of a new month.
  const current = out.filter(t => t.date.startsWith(today.slice(0, 7)));
  if (!current.some(t => t.type === "Receita")) {
    out.push({ id: "example-month-start", name: "Pagamento mensal", value: EXAMPLE_INCOME, type: "Receita", date: today, account: "demo-main" });
  }
  const dateBack = (days: number) => `${today.slice(0, 8)}${String(Math.max(1, day - days)).padStart(2, "0")}`;
  out.unshift(
    { id: "example-recent-1", name: "Café e almoço", category: "Alimentação", value: 68.70, type: "Gasto variável", date: today, account: "demo-main" },
    { id: "example-recent-2", name: "Projeto avulso", value: 780, type: "Receita", date: dateBack(1), account: "demo-main" },
    { id: "example-recent-3", name: "Passagem de ônibus", category: "Transporte", value: 148.60, type: "Gasto variável", date: dateBack(2), account: "demo-travel" },
    { id: "example-recent-4", name: "Livraria", category: "Estudos", value: 95.80, type: "Gasto variável", date: dateBack(3), account: "demo-main" },
  );
  return out;
}
