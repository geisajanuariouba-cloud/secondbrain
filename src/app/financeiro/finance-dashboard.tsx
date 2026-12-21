"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChartNoAxesCombined, Layers, Plus, Receipt, Wallet } from "lucide-react";
import type { BankAccount, Transaction } from "@/lib/data";
import { todayLocalISO } from "@/lib/date-utils";
import css from "./finance-dashboard.module.css";
import { FinanceWallet } from "./finance-wallet";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });
const fullMonth = new Intl.DateTimeFormat("pt-BR", { month: "long" });
const periods = [[12, "1 ano"], [6, "6 meses"], [3, "3 meses"], [1, "1 mês"]] as const;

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

const categoryColors = ["#cced13", "#e5f34a", "#5947f2", "#ff4755", "#ff7034", "#ffad0c"];
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export function SpendingChart({ categories }: { categories: [string, number][] }) {
  const stripe = useId();
  const [selected, setSelected] = useState<string | null>(null);
  const total = categories.reduce((sum, [, amount]) => sum + amount, 0);
  const active = categories.find(([name]) => name === selected);
  const center = 140, baseline = 137, radius = 117;
  const point = (angle: number) => [center - radius * Math.cos(angle), baseline - radius * Math.sin(angle)];
  let running = 0;
  const arcs = categories.map(([name, amount], i) => {
    const start = running / total * Math.PI;
    running += amount;
    const end = running / total * Math.PI;
    const [x, y] = point(start);
    const [x2, y2] = point(end);
    return { name, amount, color: categoryColors[i], path: `M ${x} ${y} A ${radius} ${radius} 0 0 1 ${x2} ${y2}` };
  });
  if (!arcs.length || total <= 0) return <div className={css.placeholder}><Layers size={20}/>Sem saídas no período.</div>;

  return (
    <div className={css.categoryChart}>
      <div className={css.semicircle}>
        <svg viewBox="0 0 280 138" role="img" aria-label="Distribuição das saídas por categoria em meio círculo">
          <defs>
            <pattern id={stripe} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(27)">
              <path d="M0 0v9" stroke="#405a00" strokeOpacity=".25" strokeWidth="3" />
            </pattern>
          </defs>
          <path d="M23 137 A117 117 0 0 1 257 137" fill="none" stroke="var(--fin-grid)" strokeWidth="42" />
          {arcs.map(({name, color, path}, i) => (
            <g key={name} className={css.chartSegment} data-muted={!!active && active[0] !== name}>
              <path d={path} fill="none" stroke={color} strokeWidth="42" />
              {i === 0 && <path d={path} fill="none" stroke={`url(#${stripe})`} strokeWidth="42" />}
            </g>
          ))}
        </svg>
        <div className={css.semicircleTotal} aria-live="polite">
          <strong>{brl.format(active?.[1] ?? total)}</strong>
          <span>{active ? `${active[0]} · ${percent.format(active[1] / total)}` : "Total de saídas"}</span>
        </div>
      </div>
      <ul className={css.categoryLegend} aria-label="Categorias e porcentagem das saídas">
        {arcs.map(({name, color, amount}) => (
          <li key={name}>
            <button type="button" title={`${name}: ${brl.format(amount)}`} aria-pressed={active?.[0] === name}
              onClick={() => setSelected(active?.[0] === name ? null : name)}>
              <i aria-hidden="true" style={{ background: color }} />
              <span>{name}</span>
              <strong>{percent.format(amount / total)}</strong>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CountingBalance({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const visualValue = useRef(0);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const set = (amount: number) => {
      visualValue.current = amount;
      setShown(amount);
    };
    if (motion.matches) { set(value); return; }
    const from = visualValue.current;
    if (from === value) return;
    const start = performance.now();
    const tick = (now: number) => {
      if (motion.matches) { set(value); return; }
      const fraction = Math.min(1, Math.max(0, (now - start) / 850));
      set(fraction === 1 ? value : from + (value - from) * (1 - (1 - fraction) ** 3));
      if (fraction < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <p className={css.total}>
      <span className="sr-only">{brl.format(value)}</span>
      <span aria-hidden="true" data-balance-count>{brl.format(shown)}</span>
    </p>
  );
}

function MonthFlow({ income, expense }: { income: number; expense: number }) {
  const scale = Math.max(income, expense, 1);
  return (
    <div className={css.monthFlow} role="group" aria-label="Entradas e saídas do mês">
      {[{name:"Entradas", amount:income, kind:"in"}, {name:"Saídas", amount:expense, kind:"out"}].map(({name,amount,kind}) => (
        <div className={css.monthRow} data-kind={kind} key={kind}>
          <div><span>{name}</span><strong>{brl.format(amount)}</strong></div>
          <span className={css.monthTrack} aria-hidden="true"><i style={{width: `${Math.max(0, amount) / scale * 100}%`}}/></span>
        </div>
      ))}
      {income === 0 && expense === 0 && <p className={css.helper}>Nenhum lançamento neste mês.</p>}
    </div>
  );
}

type Props = { transactions: Transaction[]; accounts: BankAccount[]; onNew: () => void; onViewAccounts: () => void; onWalletSwipe?: () => void };
export function FinanceDashboard({ transactions, accounts, onNew, onViewAccounts, onWalletSwipe }: Props) {
  const [months, setMonths] = useState<number>(6);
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
    const ranked = [...categories].filter(([, amount]) => amount > 0).sort((a, b) => b[1] - a[1]);
    const expenseCategories: [string, number][] = ranked.length > 6
      ? [...ranked.slice(0, 5), ["Demais categorias", ranked.slice(5).reduce((sum, [, value]) => sum + value, 0)]]
      : ranked;
    const thisMonth = recent.filter(t => !t.pending && t.date.slice(0, 10) >= dayKey(startMonthsAgo(end,1)) && t.date.slice(0,10) <= today);
    const monthIncome = thisMonth.reduce((sum, t) => sum + (isIncoming(t) ? t.value : 0), 0);
    const monthExpense = thisMonth.reduce((sum, t) => sum + (isIncoming(t) ? 0 : t.value), 0);
    return { recent, income, expense, points, expenseCategories, monthIncome, monthExpense, hasData: inRange.length > 0, month: fullMonth.format(end) };
  }, [transactions, months, today]);

  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const monthDelta = summary.monthIncome - summary.monthExpense;
  const visible = all ? summary.recent : summary.recent.slice(0, 4);

  return (
    <div className={css.dashboard}>
      <section className={`${css.panel} ${css.balance}`} aria-label="Resumo de saldo e movimentação">
        <div className={css.balanceHead}>
          <div><h2>Saldo em contas</h2><CountingBalance value={totalBalance} /><p className={css.helper}>Soma dos saldos cadastrados</p></div>
          <div className={css.periods} aria-label="Período do gráfico">{periods.map(([val, label]) => <button type="button" aria-pressed={months === val} data-fin-sound="switch" onClick={() => setMonths(val)} key={val}>{label}</button>)}</div>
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
        <FinanceWallet accounts={accounts} onSwipe={onWalletSwipe} />
        <button type="button" className={css.action} onClick={onNew}><Plus size={17}/> Nova transação</button>
      </section>

      <section className={`${css.panel} ${css.snapshot}`}>
        <span className={css.decor} aria-hidden="true"/>
        <div className={css.snapshotIcon}><Wallet size={21} strokeWidth={1.6}/></div>
        <div><p className={css.eyebrow}>Neste mês · {summary.month}</p><h2>Resultado do mês</h2><p className={css.snapshotAmount}>{monthDelta > 0 ? "+" : ""}{brl.format(monthDelta)}</p></div>
        <MonthFlow income={summary.monthIncome} expense={summary.monthExpense} />
      </section>

      <section className={`${css.panel} ${css.spending}`}>
        <div className={css.sectionHead}><h2>Saídas por categoria</h2><Layers size={16} aria-hidden="true" /></div>
        <p className={css.helper}>No período selecionado</p>
        <SpendingChart key={months} categories={summary.expenseCategories} />
      </section>

      <section className={`${css.panel} ${css.recent}`}>
        <div className={css.sectionHead}><h2>Últimas transações</h2>{summary.recent.length > 4 && <button type="button" className={css.ghost} data-fin-sound={all ? "close" : "switch"} onClick={() => setAll(!all)} aria-expanded={all}>{all ? "Ver menos" : "Ver todas"}</button>}</div>
        {visible.length ? <ul className={css.list}>{visible.map(t => {
          const incoming = isIncoming(t);
          return <li key={t.id}><span className={incoming ? css.iconIn : css.iconOut}>{incoming ? <ArrowDownLeft size={16}/> : <ArrowUpRight size={16}/>}</span><span className={css.txName}><strong title={t.name}>{t.name}</strong><small>{t.pending ? "Pendente" : t.category ?? t.type} · {shortDate.format(localDate(t.date))}</small></span><strong className={incoming ? css.positive : css.negative}>{incoming ? "+" : "−"}{brl.format(t.value)}</strong></li>;
        })}</ul> : <div className={css.placeholder}><Receipt size={20}/>Nenhuma transação registrada.</div>}
      </section>
    </div>
  );
}
