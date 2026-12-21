"use client";

import { useId, useMemo, useState } from "react";
import { ChartNoAxesColumnIncreasing, PiggyBank, Plus, ShieldCheck } from "lucide-react";
import type { Transaction } from "@/lib/data";
import { todayLocalISO } from "@/lib/date-utils";
import css from "./finance-investments.module.css";
import { allocationKind } from "./finance-plan-model";

type DepositKind = "Investimento" | "Reserva";
type Deposit = { transaction: Transaction; date: string; kind: DepositKind };
type Month = { key: string; label: string; fullLabel: string; invested: number; reserve: number };
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const monthShort = new Intl.DateTimeFormat("pt-BR", { month: "short" });
const monthLong = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const two = (n: number) => String(n).padStart(2, "0");
const dateKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`;
function localDate(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(`${value}T12:00:00`);
    return Number.isFinite(d.getTime()) && dateKey(d) === value ? value : null;
  }
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return null;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? dateKey(d) : null;
}
const labelDate = (value: string) => dayFormat.format(new Date(`${value}T12:00:00Z`));

export function FinanceInvestments({ transactions, onAdd }: {
  transactions: Transaction[];
  onAdd?: (type: DepositKind) => void;
}) {
  const title = useId();
  const chartTitle = useId();
  const recentTitle = useId();
  const [limit, setLimit] = useState(8);
  const today = todayLocalISO();
  const { totals, recent, months, monthTotal } = useMemo(() => {
    const totals = { Investimento: 0, Reserva: 0 };
    const keyedMonths = new Map<string, Month>();
    const [y, m] = today.split("-").map(Number);
    for (let offset = 5; offset >= 0; offset--) {
      const date = new Date(y, m - 1 - offset, 1, 12);
      const key = dateKey(date).slice(0, 7);
      keyedMonths.set(key, { key, label: monthShort.format(date).replace(".", ""), fullLabel: monthLong.format(date), invested: 0, reserve: 0 });
    }
    const recent: Deposit[] = [];
    for (const tx of transactions) {
      const allocation = allocationKind(tx);
      if (!allocation || !Number.isFinite(tx.value) || tx.value <= 0) continue;
      const type = allocation === "reserve" ? "Reserva" : "Investimento";
      const date = localDate(tx.date);
      if (!date || date > today) continue;
      recent.push({ transaction: tx, date, kind: type });
      if (tx.pending) continue;
      totals[type] += tx.value;
      const month = keyedMonths.get(date.slice(0, 7));
      if (month) month[type === "Investimento" ? "invested" : "reserve"] += tx.value;
    }
    recent.sort((a, b) => b.date.localeCompare(a.date) || b.transaction.date.localeCompare(a.transaction.date));
    const months = [...keyedMonths.values()];
    const current = months.at(-1);
    return { totals, recent, months, monthTotal: (current?.invested ?? 0) + (current?.reserve ?? 0) };
  }, [transactions, today]);
  const peak = Math.max(1, ...months.map(m => m.invested + m.reserve));
  const hasChart = months.some(m => m.invested + m.reserve > 0);

  return <section className={css.shell} aria-labelledby={title}>
    <header className={css.heading}>
      <div><h2 id={title}>Investimentos</h2><p>Acompanhe os aportes registrados em investimentos e na reserva.</p></div>
      {onAdd && <div className={css.actions}>
        <button type="button" className={css.primary} onClick={() => onAdd("Investimento")}><Plus size={15} aria-hidden="true"/> Registrar investimento</button>
        <button type="button" onClick={() => onAdd("Reserva")}><Plus size={15} aria-hidden="true"/> Registrar reserva</button>
      </div>}
    </header>
    <div className={css.stats}>
      <div className={css.panel}><div className={css.label}><ChartNoAxesColumnIncreasing size={17} aria-hidden="true"/> Aportes em investimentos</div><strong>{brl.format(totals.Investimento)}</strong><small>Total registrado até hoje</small></div>
      <div className={css.panel}><div className={css.label}><ShieldCheck size={17} aria-hidden="true"/> Aportes na reserva</div><strong>{brl.format(totals.Reserva)}</strong><small>Total registrado até hoje</small></div>
      <div className={css.panel}><div className={css.label}><PiggyBank size={17} aria-hidden="true"/> Aportes neste mês</div><strong>{brl.format(monthTotal)}</strong><small>Investimentos + reserva</small></div>
    </div>
    <p className={css.disclaimer}>Esses valores somam apenas os aportes lançados até hoje. Não mostram saldo de carteira, cotações ou rendimentos.</p>
    <div className={css.details}>
      <section className={css.panel} aria-labelledby={chartTitle}>
        <h3 id={chartTitle}>Aportes por mês</h3>
        <p className={css.muted}>Últimos 6 meses, incluindo o atual</p>
        {!hasChart && <p className={css.empty}>Ainda não há aportes confirmados neste período.</p>}
        <ul className={css.months} aria-label="Aportes mensais por tipo">
          {months.map(month => {
            const name = `${month.fullLabel}: investimentos ${brl.format(month.invested)}, reserva ${brl.format(month.reserve)}`;
            return <li key={month.key} className={css.month} title={name}>
              <span className={css.track} aria-hidden="true">
                <span data-kind="investment" style={{height: `${month.invested / peak * 100}%`}}/>
                <span data-kind="reserve" style={{height: `${month.reserve / peak * 100}%`}}/>
              </span>
              <span className={css.monthName} aria-hidden="true">{month.label}</span>
              <span className="sr-only">{name}</span>
            </li>;
          })}
        </ul>
        <div className={css.legend} aria-hidden="true"><span data-kind="investment">Investimentos</span><span data-kind="reserve">Reserva</span></div>
      </section>
      <section className={css.panel} aria-labelledby={recentTitle}>
        <h3 id={recentTitle}>Movimentações recentes</h3>
        {!recent.length ? <p className={css.empty}>Nenhum aporte registrado ainda.</p> : <ul className={css.recent}>
          {recent.slice(0,limit).map(({transaction: tx,date,kind}) => <li key={tx.id}>
            <div><strong>{tx.name}</strong><small>{kind} · {labelDate(date)}{tx.pending && <em>Pendente</em>}</small></div>
            <strong className={css.amount}>{brl.format(tx.value)}</strong>
          </li>)}
        </ul>}
        {recent.length > limit && <button type="button" className={css.more} onClick={() => setLimit(v => v+8)}>Mostrar mais movimentações</button>}
      </section>
    </div>
  </section>;
}
