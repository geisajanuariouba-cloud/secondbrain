import { BUDGET_CATEGORIES, RECURRING_EXPENSES, type Transaction } from "@/lib/data";
import { todayLocalISO } from "@/lib/date-utils";
import { exampleBudget, exampleRecurringExpenses } from "./finance-example";
import { estimateMonthlyIncome } from "./finance-income";
import { transactionDateKey } from "./finance-transaction-dates";

export const PLAN_KEY = "financeiro-planejamento-v1";
export const SCHEDULES = ["Semanal", "Mensal", "Trimestral", "Semestral", "Anual"] as const;
export const VARIABLE_CATEGORIES = [
  "Alimentação", "Estudos", "Saúde & Beleza", "Lazer", "Transporte", "Moradia", "Roupas", "Assinaturas", "Outros",
];

export type FixedExpense = {
  id: string; name: string; category: string; kind: "subscription" | "bill";
  mode: "constant" | "variable"; schedule: typeof SCHEDULES[number]; anchor: string;
  estimate: number; ceiling: number | null; percent: number | null;
};
export type VariableLimit = { id: string; name: string; percent: number };
export const ALLOCATIONS = [
  { id:"finance-allocation-reserve", name:"Reserva", type:"Reserva", tone:"reserve" },
  { id:"finance-allocation-investment", name:"Investimentos", type:"Investimento", tone:"investment" },
] as const;
export type AllocationTone = typeof ALLOCATIONS[number]["tone"];
export type PlanPayment = { itemId: string; due: string; date: string; amount: number };
export type FinancePlan = { fixed: FixedExpense[]; variable: VariableLimit[]; payments: PlanPayment[] };
export const MAX_MONEY = 1_000_000_000;
const mstep = { Mensal:1, Trimestral:3, Semestral:6, Anual:12 };
const cents = (n: number) => Math.round(n * 100);
const moneyEqual = (a: number, b: number) => cents(a) === cents(b);
const norm = (s: string) => s.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export const sameExpenseName = (a: string, b: string) => norm(a) === norm(b);
export function allocationLabel(name: string): AllocationTone | null {
  const label = norm(name);
  if (["reserva","reserva de emergencia"].includes(label)) return "reserve";
  if (["investimento","investimentos"].includes(label)) return "investment";
  return null;
}
export function allocationKind(tx: Transaction): AllocationTone | null {
  if (tx.type === "Reserva") return "reserve";
  if (tx.type === "Investimento") return "investment";
  if (tx.type === "Gasto variável" || tx.type === "Gasto fixo") return allocationLabel(tx.category ?? "");
  return null;
}

function iso(y: number, m: number, d: number) {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
export function validDate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y,m,d] = s.split("-").map(Number);
  return y >= 1900 && y <= 2199 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y,m,0)).getUTCDate();
}
export function moveMonth(month: string, delta: number) {
  const [y,m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + delta, 1));
  return iso(date.getUTCFullYear(), date.getUTCMonth() + 1, 1).slice(0, 7);
}
export function dueDates(item: FixedExpense, month: string) {
  const [y,m,d] = item.anchor.split("-").map(Number);
  const [yy,mm] = month.split("-").map(Number);
  const last = new Date(Date.UTC(yy,mm,0)).getUTCDate();
  const monthsDiff = (yy - y) * 12 + mm - m;
  if (monthsDiff < 0) return [];
  if (item.schedule !== "Semanal") {
    return monthsDiff % mstep[item.schedule] === 0 ? [iso(yy, mm, Math.min(d, last))] : [];
  }
  const day = 86400000;
  const anchor = Date.UTC(y, m-1, d);
  const start = Date.UTC(yy, mm-1, 1);
  const end = Date.UTC(yy, mm-1, last);
  const first = anchor + Math.max(0, Math.ceil((start-anchor) / (7*day))) * 7*day;
  const dates: string[] = [];
  for (let date=first; date<=end; date+=7*day) dates.push(new Date(date).toISOString().slice(0,10));
  return dates;
}

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isLabel = (v: unknown): v is string => typeof v === "string" && v.trim().length >= 1 && v.length <= 120;
const isMoney = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MAX_MONEY;
const isPercent = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100;
export function validPlan(v: unknown): v is FinancePlan {
  return isRecord(v) && Array.isArray(v.fixed) && v.fixed.every(f =>
    isRecord(f) && isLabel(f.id) && isLabel(f.name) && isLabel(f.category) &&
    (f.kind === "subscription" || f.kind === "bill") && (f.mode === "constant" || f.mode === "variable") &&
    SCHEDULES.some(s => s === f.schedule) && validDate(f.anchor) && isMoney(f.estimate) &&
    (f.ceiling === null || isMoney(f.ceiling)) && (f.percent === null || isPercent(f.percent))
  ) && Array.isArray(v.variable) && v.variable.every(x => isRecord(x) && isLabel(x.id) && isLabel(x.name) && isPercent(x.percent))
    && Array.isArray(v.payments) && v.payments.every(x => isRecord(x) && isLabel(x.itemId) && validDate(x.due) && validDate(x.date) && isMoney(x.amount));
}

export function starterPlan(example: boolean, legacyPaid: Record<string, boolean> = {}): FinancePlan {
  const fixed: FixedExpense[] = (example ? exampleRecurringExpenses() : RECURRING_EXPENSES).map(item => {
    const variable = ["agua","luz","agua e luz","energia","energia e agua","cartao de credito"].includes(norm(item.name));
    return { id:item.id, name:item.name, category:item.category, kind:item.category==="Assinaturas"?"subscription":"bill",
      mode: variable ? "variable" : "constant", schedule:item.frequency, anchor:item.nextDue, estimate:item.value,
      ceiling:null, percent:null };
  });
  if (example) {
    const energy: FixedExpense = { id:"demo-energy", name:"Energia elétrica",category:"Moradia",kind:"bill",mode:"variable",schedule:"Mensal",
      anchor:todayLocalISO().slice(0,7)+"-10",estimate:220,ceiling:300,percent:4 };
    fixed.push(energy);
  }
  const entries = example ? exampleBudget([]) : BUDGET_CATEGORIES;
  const variable = entries.map(x => ({ id:x.id, name:x.name === "Lazer & Compras" ? "Lazer" : x.name, percent:x.percentage - (example && (x.name==="Moradia"||x.name==="Lazer")?4:0) }));
  if (example) variable.push({id:ALLOCATIONS[1].id,name:"Investimentos",percent:8});
  // Legacy paid flags describe the old item date, not whichever month is now open.
  const payments = (example ? exampleRecurringExpenses() : RECURRING_EXPENSES)
    .filter(item => example ? item.paid : legacyPaid[item.id] === true)
    .map(item => ({ itemId:item.id, due:item.nextDue, date:item.nextDue, amount:item.value }));
  return { fixed, variable, payments };
}

export function forecast(plan: FinancePlan, transactions: Transaction[], month: string, today: string) {
  const income = estimateMonthlyIncome(transactions, month <= today.slice(0,7) ? month+"-01" : today);
  const all = transactions.filter(t => {
    const day=transactionDateKey(t.date);
    return !t.pending && !!day && day.startsWith(month+"-") && day <= today && t.value >= 0 && Number.isFinite(t.value);
  });
  const fixedLedger = all.filter(t => t.type === "Gasto fixo" && !allocationKind(t));
  const variableLedger = all.filter(t => (t.type === "Gasto variável" || t.type === "Empréstimo(Retirada)") && !allocationKind(t));
  const allocations = ALLOCATIONS.map(({id,name,tone}) => {
    const existing=plan.variable.find(item=>allocationLabel(item.name)===tone);
    const spent=all.filter(item=>allocationKind(item)===tone).reduce((sum, item)=>sum+item.value,0);
    return {tone,item:{id:existing?.id??id,name,percent:existing?.percent??0},spent,limit:existing&&income?income.value*existing.percent/100:null,configured:!!existing};
  });
  const used = new Set<Transaction>();
  const fixed = plan.fixed.map(item => {
    const due = dueDates(item, month);
    const confirmed = plan.payments.filter(p => p.itemId === item.id && p.date.startsWith(month+"-") && p.date <= today);
    const ledger = fixedLedger.filter(t => !used.has(t) && sameExpenseName(t.name,item.name));
    ledger.forEach(t=>used.add(t));
    const ledgerAboveInvoice = item.ceiling !== null && ledger.some(t => cents(t.value) > cents(item.ceiling!));
    const ledgerSum = ledger.reduce((s,t)=>s+t.value,0);
    const unmatchedPayments = confirmed.filter(p => {
      const hit = ledger.findIndex(t => moneyEqual(t.value,p.amount));
      if (hit < 0) return true;
      ledger.splice(hit,1);
      return false;
    });
    const projected = due.length * item.estimate;
    const realized = ledgerSum + unmatchedPayments.reduce((s,p)=>s+p.amount,0);
    const fixedCeiling = item.ceiling !== null && due.length > 0 ? item.ceiling * due.length : null;
    const percentCeiling = item.percent !== null && income ? income.value * item.percent / 100 : null;
    const thresholds = [fixedCeiling,percentCeiling].filter((v):v is number => v !== null);
    const limit = thresholds.length ? Math.min(...thresholds) : null;
    const invoiceExceeded = ledgerAboveInvoice || (item.ceiling !== null && confirmed.some(p => cents(p.amount) > cents(item.ceiling!)));
    return {item,due,projected,realized,limit,invoiceExceeded};
  });
  const variableTotals = new Map<string, number>();
  for (const entry of variableLedger) {
    const cat = entry.type==="Reserva" ? "Reserva" : entry.category ?? "Outros";
    variableTotals.set(norm(cat),(variableTotals.get(norm(cat))??0)+entry.value);
  }
  const variable = plan.variable.filter(item=>!allocationLabel(item.name)).map(item => {
    const key = norm(item.name);
    const spent = variableTotals.get(key) ?? 0;
    variableTotals.delete(key);
    return { item, spent, limit: income ? income.value * item.percent/100 : null };
  });
  const unassignedFixed = fixedLedger.filter(t => !used.has(t)).reduce((s,t)=>s+t.value,0);
  const unassignedVariable = [...variableTotals.values()].reduce((s,v)=>s+v,0);
  return {
    income, fixed, variable, allocations, unassignedFixed, unassignedVariable,
    projected: fixed.reduce((s,f)=>s+f.projected,0),
    totalFixed: unassignedFixed + fixed.reduce((s,f)=>s+f.realized,0),
    totalVariable: variableLedger.reduce((s,t)=>s+t.value,0),
    variableLimits: variable.reduce((s,v)=>s+(v.limit??0),0),
    variablePercent: variable.reduce((s,v)=>s+v.item.percent,0),
  };
}
export const aboveLimit = (value: number, limit: number | null) => limit !== null && cents(value) > cents(limit);
