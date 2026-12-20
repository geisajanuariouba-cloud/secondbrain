"use client";

import { useId, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChartNoAxesCombined, ChevronLeft, ChevronRight, CreditCard, Layers, Plus, Receipt, Wallet } from "lucide-react";
import type { BankAccount, Transaction } from "@/lib/data";
import { todayLocalISO } from "@/lib/date-utils";
import css from "./finance-dashboard.module.css";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });
const shortMonth = new Intl.DateTimeFormat("pt-BR", { month: "short" });
const periods = [[12, "1 ano"], [6, "6 meses"], [3, "3 meses"], [1, "1 mês"]] as const;
const cardColors = ["#b9572d", "#8e5943", "#455663", "#694966", "#38655a"];

function localDate(iso: string) { return new Date(`${iso.slice(0, 10)}T12:00:00`); }
function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function startMonthsAgo(date: Date, count: number) { return new Date(date.getFullYear(), date.getMonth() - count + 1, 1, 12); }
function isIncoming(tx: Transaction) { return tx.type === "Receita" || tx.type === "Empréstimo(Entrada)"; }

type Point = { date: Date; value: number };
function BalanceChart({ points, hasData }: { points: Point[]; hasData: boolean }) {
  const gradient = useId();
  const [hover, setHover] = useState<number | null>(null);
  const past = points.map(p => p.value);
  const low = Math.min(0, ...past);
  const high = Math.max(0, ...past);
  const span = high - low || 100;
  const usableHigh = high === low ? high + span / 2 : high;
  const x = (i: number) => 2 + i * 716 / Math.max(1, points.length - 1);
  const y = (n: number) => 16 + (usableHigh - n) / span * 146;
  const line = points.length === 1 ? `M2,${y(points[0].value)}L718,${y(points[0].value)}` : points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(2)},${y(p.value).toFixed(2)}`).join("");
  const active = hover === null ? null : points[Math.min(hover, points.length - 1)];
  const markers = [0, .25, .5, .75, 1];
  return (
    <div className={css.chart}>
      <div className={css.chartInner}>
        <div className={css.plot} {...(hasData ? {
          tabIndex: 0, role: "slider", "aria-label": "Consultar saldo dos lançamentos por data", "aria-valuemin": 0,
          "aria-valuemax": points.length - 1, "aria-valuenow": active ? Math.min(hover!, points.length - 1) : points.length - 1,
          "aria-valuetext": `${shortDate.format((active ?? points[points.length - 1]).date)}: ${brl.format((active ?? points[points.length - 1]).value)}`,
          onFocus: () => setHover(i => i ?? points.length - 1),
          onBlur: () => setHover(null),
          onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
            if (!["ArrowRight","ArrowLeft","ArrowDown","ArrowUp","Home","End"].includes(e.key)) return;
            e.preventDefault();
            const step = ["ArrowRight", "ArrowUp"].includes(e.key) ? 1 : -1;
            setHover(i => e.key === "Home" ? 0 : e.key === "End" ? points.length - 1 : Math.min(points.length - 1, Math.max(0, (i ?? points.length - 1) + step)));
          },
        } : {})} onPointerMove={hasData ? (e) => {
          const bounds = e.currentTarget.getBoundingClientRect();
          setHover(Math.min(points.length - 1, Math.max(0, Math.round((e.clientX - bounds.left) / bounds.width * (points.length - 1)))));
        } : undefined} onPointerLeave={() => setHover(null)}>
          <svg viewBox="0 0 720 174" preserveAspectRatio="none" role="img" aria-label={hasData ? "Evolução do saldo dos lançamentos no período" : "Nenhum lançamento no período"}>
            <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="var(--fin-plot)" stopOpacity=".49"/><stop offset="1" stopColor="var(--fin-plot)" stopOpacity=".025"/></linearGradient></defs>
            {markers.map(v => <line key={v} x1="0" x2="720" y1={16 + v * 146} y2={16 + v * 146} stroke="var(--fin-grid)" vectorEffect="non-scaling-stroke" />)}
            {hasData && <>
              <path d={`${line}L718,${y(0)}L2,${y(0)}Z`} fill={`url(#${gradient})`} />
              <path d={line} fill="none" stroke="var(--fin-plot)" strokeWidth="2.4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
              {active && <line x1={x(Math.min(hover!, points.length - 1))} x2={x(Math.min(hover!, points.length - 1))} y1={y(active.value)} y2="173" stroke="var(--fin-plot)" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />}
            </>}
          </svg>
          {!hasData && <div className={css.emptyChart}><ChartNoAxesCombined size={21}/>Nenhum lançamento no período</div>}
          {active && <div className={css.tooltip} style={{ left: `${Math.max(17, Math.min(83, 100 * (hover ?? 0) / Math.max(1, points.length - 1)))}%` }}>{shortDate.format(active.date)} <strong>{brl.format(active.value)}</strong></div>}
        </div>
        <div className={css.axis}>{hasData && markers.map(v => <span key={v}>{compact.format(usableHigh - v * span)}</span>)}</div>
      </div>
      <div className={css.dates}>{markers.filter(v => points.length >= 5 || v === 0).map(v => <span key={v}>{shortDate.format(points[Math.round(v * (points.length - 1))].date)}</span>)}</div>
    </div>
  );
}

type Props = { transactions: Transaction[]; accounts: BankAccount[]; onNew: () => void; onViewAccounts: () => void };
export function FinanceDashboard({ transactions, accounts, onNew, onViewAccounts }: Props) {
  const [months, setMonths] = useState<number>(6);
  const [accountIndex, setAccountIndex] = useState(0);
  const [all, setAll] = useState(false);
  const today = todayLocalISO();
  const summary = useMemo(() => {
    const end = localDate(today);
    const start = startMonthsAgo(end, months);
    const startISO = dayKey(start);
    const recent = transactions.filter(tx => Number.isFinite(localDate(tx.date).getTime())).sort((a, b) => b.date.localeCompare(a.date));
    const inRange = recent.filter(tx => !tx.pending && tx.date.slice(0, 10) >= startISO && tx.date.slice(0, 10) <= today);
    let income = 0, expense = 0;
    const days = new Map<string, number>();
    const categories = new Map<string, number>();
    for (const tx of inRange) {
      const incoming = isIncoming(tx);
      if (incoming) income += tx.value;
      else {
        expense += tx.value;
        const category = tx.category ?? (tx.type === "Reserva" ? "Reserva" : "Outros");
        categories.set(category, (categories.get(category) ?? 0) + tx.value);
      }
      const day = tx.date.slice(0, 10);
      days.set(day, (days.get(day) ?? 0) + (incoming ? tx.value : -tx.value));
    }
    const points: Point[] = [];
    let total = 0;
    for (const date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
      total += days.get(dayKey(date)) ?? 0;
      points.push({ date: new Date(date), value: total });
    }
    const bars = [...categories].sort((a,b) => b[1] - a[1]).slice(0, 6);
    const thisMonth = recent.filter(t => !t.pending && t.date.slice(0, 10) >= dayKey(startMonthsAgo(end,1)) && t.date.slice(0,10) <= today);
    const monthDelta = thisMonth.reduce((sum, t) => sum + (isIncoming(t) ? t.value : -t.value), 0);
    return { recent, income, expense, points, bars, monthDelta, hasData: inRange.length > 0, month: shortMonth.format(end).replace(".", "") };
  }, [transactions, months, today]);

  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const index = accounts.length ? accountIndex % accounts.length : 0;
  const account = accounts[index];
  const visible = all ? summary.recent : summary.recent.slice(0, 4);

  return (
    <div className={css.dashboard}>
      <section className={`${css.panel} ${css.balance}`} aria-label="Resumo de saldo e movimentação">
        <div className={css.balanceHead}>
          <div><h2>Saldo em contas</h2><p className={css.total}>{brl.format(totalBalance)}</p><p className={css.helper}>Soma dos saldos cadastrados</p></div>
          <div className={css.periods} aria-label="Período do gráfico">{periods.map(([val, label]) => <button type="button" aria-pressed={months === val} onClick={() => setMonths(val)} key={val}>{label}</button>)}</div>
        </div>
        <BalanceChart key={months} points={summary.points} hasData={summary.hasData} />
        <div className={css.balanceFoot}>
          <span className={css.chartKey}><i/>Saldo dos lançamentos no período</span>
          <div className={css.flow}>
            <span><ArrowDownLeft size={14}/><span>Entradas</span> <strong>{brl.format(summary.income)}</strong></span>
            <span><ArrowUpRight size={14}/><span>Saídas</span> <strong>{brl.format(summary.expense)}</strong></span>
          </div>
        </div>
      </section>

      <section className={`${css.panel} ${css.accounts}`}>
        <div className={css.sectionHead}><h2>Minhas contas</h2><button type="button" className={css.ghost} onClick={onViewAccounts}>Ver contas <ArrowUpRight size={14}/></button></div>
        {account ? <>
          <div className={css.stack}>
            {accounts.length > 2 && <div className={css.backCard} aria-hidden="true"/>}
            {accounts.length > 1 && <div className={css.midCard} aria-hidden="true"/>}
            <div className={css.accountCard} key={account.id} style={{ "--account-ink": cardColors[index % cardColors.length] } as React.CSSProperties}>
              <div className={css.cardLine}><strong>{account.bank}</strong><CreditCard size={23} strokeWidth={1.45}/></div>
              <p>{account.name}</p>
              <div className={css.cardLine}><div><small>Saldo cadastrado</small><strong className={css.cardValue}>{brl.format(account.balance)}</strong></div><span>{account.type}</span></div>
            </div>
          </div>
          {accounts.length > 1 && <div className={css.pager}>
            <span>{index + 1} / {accounts.length}</span>
            <div><button type="button" aria-label="Conta anterior" onClick={() => setAccountIndex((index + accounts.length - 1) % accounts.length)}><ChevronLeft size={17}/></button><button type="button" aria-label="Próxima conta" onClick={() => setAccountIndex((index + 1) % accounts.length)}><ChevronRight size={17}/></button></div>
          </div>}
        </> : <p className={css.placeholder}>Nenhuma conta cadastrada.</p>}
        <button type="button" className={css.action} onClick={onNew}><Plus size={17}/> Nova transação</button>
      </section>

      <section className={`${css.panel} ${css.snapshot}`}>
        <span className={css.decor} aria-hidden="true"/>
        <div className={css.snapshotIcon}><Wallet size={21} strokeWidth={1.6}/></div>
        <div><p className={css.eyebrow}>Neste mês · {summary.month}</p><h2>Resultado do mês</h2><p className={css.snapshotAmount}>{summary.monthDelta > 0 ? "+" : ""}{brl.format(summary.monthDelta)}</p><p className={css.helper}>Entradas menos saídas registradas.</p></div>
      </section>

      <section className={`${css.panel} ${css.spending}`}>
        <div className={css.sectionHead}><h2>Saídas por categoria</h2><Layers size={16} aria-hidden="true" /></div>
        <p className={css.helper}>No período selecionado</p>
        {summary.bars.length ? <div className={css.bars}>{summary.bars.map(([name,value], i) => <div key={name} className={css.barColumn} title={`${name}: ${brl.format(value)}`}>
          <span>{compact.format(value)}</span><div className={css.bar} data-top={i === 0} style={{ "--height": `${Math.max(5, value / summary.bars[0][1] * 100)}%` } as React.CSSProperties}/><small>{name}</small>
        </div>)}</div> : <div className={css.placeholder}><Layers size={20}/>Sem saídas no período.</div>}
      </section>

      <section className={`${css.panel} ${css.recent}`}>
        <div className={css.sectionHead}><h2>Últimas transações</h2>{summary.recent.length > 4 && <button type="button" className={css.ghost} onClick={() => setAll(!all)} aria-expanded={all}>{all ? "Ver menos" : "Ver todas"}</button>}</div>
        {visible.length ? <ul className={css.list}>{visible.map(t => {
          const incoming = isIncoming(t);
          return <li key={t.id}><span className={incoming ? css.iconIn : css.iconOut}>{incoming ? <ArrowDownLeft size={16}/> : <ArrowUpRight size={16}/>}</span><span className={css.txName}><strong title={t.name}>{t.name}</strong><small>{t.pending ? "Pendente" : t.category ?? t.type} · {shortDate.format(localDate(t.date))}</small></span><strong className={incoming ? css.positive : css.negative}>{incoming ? "+" : "−"}{brl.format(t.value)}</strong></li>;
        })}</ul> : <div className={css.placeholder}><Receipt size={20}/>Nenhuma transação registrada.</div>}
      </section>
    </div>
  );
}
