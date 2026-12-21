import { todayLocalISO } from "@/lib/date-utils";
import type { BankAccount, BudgetCategory, RecurringExpense, Transaction } from "@/lib/data";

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
  ["Aporte para a reserva", "Reserva", 420, 9, "Reserva"],
  ["Aporte em investimentos", "Investimentos", 360, 11, "Investimento"],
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
      add(when, name, value * (0.9 + ((offset + i * 2) % 5) * 0.07), type, category, (category === "Reserva" || category === "Investimentos") ? "demo-reserve" : "demo-main");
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
  return out.map((item, i) => ({
    ...item,
    method: item.type === "Receita" || item.type === "Reserva" || item.type === "Investimento" ? "Transferência"
      : item.category === "Moradia" ? "Boleto"
      : (["Pix", "Cartão de crédito", "Cartão de débito", "Dinheiro"] as const)[i % 4],
  }));
}

const recurringFixtures = [
  ["Aluguel do apartamento", 1780, "Mensal", "Moradia", -10, true, "var(--c-blue)", "🏠"],
  ["Internet residencial", 119.90, "Mensal", "Assinaturas", -4, true, "var(--c-cyan)", "📶"],
  ["Aula de inglês", 325, "Mensal", "Estudos", 2, false, "var(--secondary)", "📚"],
  ["Academia", 129.90, "Mensal", "Saúde & Beleza", 6, false, "var(--c-green)", "🏋️"],
  ["Curso de fotografia", 220, "Trimestral", "Estudos", 12, false, "var(--c-amber)", "📷"],
  ["Revisão da bicicleta", 180, "Semestral", "Transporte", -7, true, "var(--accent)", "🚲"],
  ["Seguro residencial", 420, "Anual", "Moradia", 23, false, "var(--c-rose)", "🛡️"],
] as const;

export function exampleRecurringExpenses(): RecurringExpense[] {
  const [year, month, day] = todayLocalISO().split("-").map(Number);
  return recurringFixtures.map(([name, value, frequency, category, offset, paid, color, emoji], index) => {
    const date = new Date(year, month - 1, day + offset, 12);
    const nextDue = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return { id: `example-recurring-${index}`, name, value, frequency, category, nextDue, paid, color, emoji };
  });
}

const exampleLimits = [
  ["Moradia", 30, "🏠", "var(--c-blue)"],
  ["Alimentação", 15, "🍽️", "var(--c-green)"],
  ["Estudos", 10, "📚", "var(--secondary)"],
  ["Saúde & Beleza", 8, "🏋️", "var(--c-rose)"],
  ["Transporte", 3, "🚌", "var(--c-cyan)"],
  ["Lazer", 8, "🎬", "var(--c-lilac)"],
  ["Assinaturas", 6, "📱", "var(--accent)"],
  ["Reserva", 16, "🛟", "var(--c-emerald)"],
  ["Outros", 4, "🧾", "var(--c-amber)"],
] as const;

export function exampleBudget(transactions: Transaction[]): BudgetCategory[] {
  const today = todayLocalISO();
  const groups = new Map<string, number>();
  for (const transaction of transactions) {
    if (transaction.pending || transaction.type === "Receita" || transaction.type === "Empréstimo(Entrada)" || transaction.type === "Investimento") continue;
    if (!transaction.date.startsWith(today.slice(0, 7)) || transaction.date.slice(0, 10) > today) continue;
    const category = transaction.type === "Reserva" ? "Reserva" : transaction.category;
    const group = exampleLimits.find(([name]) => name === category)?.[0] ?? "Outros";
    groups.set(group, (groups.get(group) ?? 0) + transaction.value);
  }
  return exampleLimits.map(([name, percentage, emoji, color], index) => ({
    id: `example-budget-${index}`, name, percentage, emoji, color, spent: groups.get(name) ?? 0,
  }));
}
