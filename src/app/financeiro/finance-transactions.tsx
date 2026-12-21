"use client";

import { useId, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Banknote, Bus, CalendarDays, ChevronDown, CreditCard, GraduationCap, HeartPulse, House, Plus, QrCode, ReceiptText, Shield, ShoppingBag, Ticket, TrendingUp, Utensils, Wallet } from "lucide-react";
import { TRANSACTION_METHODS, type Transaction, type TransactionMethod } from "@/lib/data";
import { todayLocalISO } from "@/lib/date-utils";
import { transactionDateKey, transactionRange } from "./finance-transaction-dates";
import type { TransactionPeriod, TransactionRange } from "./finance-transaction-dates";
import css from "./finance-transactions.module.css";

const periods: { id: TransactionPeriod; label: string }[] = [
  {id:"today",label:"Hoje"}, {id:"week",label:"1 semana"}, {id:"month",label:"1 mês"},
  {id:"quarter",label:"3 meses"}, {id:"semester",label:"6 meses"}, {id:"year",label:"1 ano"},
  {id:"custom",label:"Personalizado"},
];
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const formatDay = (key: string) => dateFmt.format(new Date(`${key}T12:00:00Z`));
const isIncoming = (row: Transaction) => row.type === "Receita" || row.type === "Empréstimo(Entrada)";
type Row = { item: Transaction; day: string };
const confirmedCents = (rows: Row[]) => rows.reduce((sum, {item}) =>
  item.pending || !Number.isFinite(item.value) ? sum : sum + Math.round(item.value * 100), 0);


function PendingDetails({ item, onExplain }: { item: Transaction; onExplain: (id: string, explanation: string) => void }) {
  const [explanation, setExplanation] = useState("");
  return <details className={css.pending}>
    <summary>Identificar lançamento</summary>
    <form onSubmit={e => { e.preventDefault(); if (explanation.trim()) onExplain(item.id, explanation.trim()); }}>
      <label>Descrição da transação<input required maxLength={120} value={explanation} onChange={e => setExplanation(e.target.value)} /></label>
      <button type="submit" className={css.add}>Salvar descrição</button>
    </form>
  </details>;
}

const categoryIcons = {
  "Alimentação": Utensils, "Estudos": GraduationCap, "Transporte": Bus, "Moradia": House,
  "Saúde & Beleza": HeartPulse, "Lazer": Ticket, "Roupas": ShoppingBag, "Assinaturas": CreditCard,
};
const methodIcons: Partial<Record<TransactionMethod, typeof Wallet>> = {
  "Pix":QrCode, "Cartão de crédito":CreditCard, "Cartão de débito":CreditCard, "Transferência":ArrowLeftRight,
  "Boleto":ReceiptText, "Dinheiro":Banknote, "Débito automático":Banknote,
};
function TransactionMethodCell({ item, onChange }: { item: Transaction; onChange?: (id:string, method?:TransactionMethod)=>void }) {
  const [editing,setEditing] = useState(false);
  const [picked,setPicked] = useState<TransactionMethod | "">("");
  const method = item.method && TRANSACTION_METHODS.includes(item.method) ? item.method : undefined;
  const Icon = method ? methodIcons[method] ?? Wallet : Wallet;
  if (editing && onChange) return (
    <form className={css.methodEditor} onSubmit={e=>{e.preventDefault();onChange(item.id,picked||undefined);setEditing(false);}}
      onKeyDown={e=>{if(e.key==="Escape")setEditing(false);}}>
      <select aria-label={`Editar método de ${item.name}`} value={picked} onChange={e=>setPicked(e.target.value as TransactionMethod|"")} autoFocus>
        <option value="">Não informado</option>
        {TRANSACTION_METHODS.map(option=><option key={option}>{option}</option>)}
      </select>
      <button type="submit" className={css.methodSave}>Salvar</button>
      <button type="button" className={css.methodCancel} onClick={()=>setEditing(false)} aria-label="Cancelar edição do método">×</button>
    </form>
  );
  return onChange ? <button type="button" className={css.methodButton} aria-label={`Método de ${item.name}: ${method??"Não informado"}`}
    onClick={()=>{setPicked(method??"");setEditing(true);}}><Icon size={14}/><span>{method??"Não informado"}</span><ChevronDown size={12}/></button>
    : <span className={css.methodButton}><Icon size={14}/>{method??"Não informado"}</span>;
}

function TransactionColumn({ title, incoming, rows, onExplainPending, onChangeMethod }: {
  title:string;incoming:boolean;rows:Row[];
  onExplainPending?:(id:string, explanation:string)=>void;
  onChangeMethod?:(id:string, method?:TransactionMethod)=>void;
}) {
  const heading = useId();
  const [limit, setLimit] = useState(30);
  const total = confirmedCents(rows) / 100;
  const pending = rows.filter(({item}) => item.pending).length;
  const Icon = incoming ? ArrowDownLeft : ArrowUpRight;
  return <section aria-labelledby={heading} className={css.column} data-kind={incoming ? "in" : "out"}>
    <header className={css.columnHead}>
      <div><h3 id={heading}><Icon size={18} aria-hidden="true"/>{title}</h3><p>{rows.length} {rows.length === 1 ? "lançamento" : "lançamentos"}{pending > 0 && ` · ${pending} ${pending === 1 ? "pendente" : "pendentes"}`}</p></div>
      <div className={css.total}><strong>{brl.format(total)}</strong>{pending > 0 && <small>Total sem pendências</small>}</div>
    </header>
    {rows.length === 0 ? <p className={css.empty}>Nenhum lançamento neste período.</p> : <>
      <table className={css.table} aria-labelledby={heading} role="table">
        <colgroup><col style={{width:"25%"}}/><col style={{width:"13%"}}/><col style={{width:"18%"}}/><col style={{width:"13%"}}/><col style={{width:"17%"}}/><col style={{width:"14%"}}/></colgroup>
        <thead><tr role="row"><th scope="col">Nome</th><th scope="col">Valor</th><th scope="col">Método</th><th scope="col">Data</th><th scope="col">Categoria</th><th scope="col">Tipo</th></tr></thead>
        <tbody role="rowgroup">{rows.slice(0,limit).map(({item,day})=>{
          const category = item.category ?? (incoming ? item.type : item.type==="Reserva" ? "Reserva" : item.type==="Investimento" ? "Investimentos" : "Não informada");
          const CategoryIcon = item.type === "Reserva" ? Shield : item.type==="Investimento" ? TrendingUp : incoming ? Banknote :
            categoryIcons[category as keyof typeof categoryIcons] ?? ReceiptText;
          return <tr className={css.dataRow} key={item.id} role="row">
            <td className={css.nameCell} role="cell">
              <div className={css.nameWrap}><span className={css.rowIcon}><CategoryIcon size={16} aria-hidden="true"/></span>
                <div><strong>{item.name}</strong>{item.pending && <small className={css.pendingBadge}>Pendente</small>}</div>
              </div>
              {item.pending&&onExplainPending&&<PendingDetails item={item} onExplain={onExplainPending}/>}
            </td>
            <td className={css.valueCell} role="cell"><strong className={css.amount}>{incoming ? "+" : "−"}{brl.format(Math.abs(item.value))}</strong></td>
            <td className={css.methodCell} role="cell"><span className={css.mobileLabel} aria-hidden="true">Método</span><TransactionMethodCell item={item} onChange={onChangeMethod}/></td>
            <td className={css.dateCell} role="cell"><span className={css.mobileLabel} aria-hidden="true">Data</span><time dateTime={day}>{formatDay(day)}</time></td>
            <td className={css.categoryCell} role="cell"><span className={css.mobileLabel} aria-hidden="true">Categoria</span><span className={css.category}>{category}</span></td>
            <td className={css.typeCell} role="cell"><span className={css.direction}><Icon size={13} aria-hidden="true"/>{incoming?"Entrada":"Saída"}</span></td>
          </tr>;
        })}</tbody>
      </table>
      {rows.length > limit && <button type="button" className={css.more} onClick={() => setLimit(v => v + 30)}>Mostrar mais {title.toLocaleLowerCase("pt-BR")} ({rows.length - limit} restantes)</button>}
    </>}
  </section>;
}

export function FinanceTransactions({ transactions, onAdd, onExplainPending, onChangeMethod }: {
  transactions: Transaction[]; onAdd?: () => void; onExplainPending?: (id: string, explanation: string) => void; onChangeMethod?: (id:string, method?:TransactionMethod)=>void;
}) {
  const today = todayLocalISO();
  const heading = useId();
  const [period, setPeriod] = useState<TransactionPeriod>("month");
  const [custom, setCustom] = useState<TransactionRange>(() => ({ start: today, end: today }));
  const range = transactionRange(period, today, custom);
  const start = range?.start, end = range?.end;
  const key = range ? `${range.start}/${range.end}` : "invalid";
  const selected = useMemo(() => {
    const found = { in: [] as Row[], out: [] as Row[] };
    if (!start || !end) return found;
    for (const item of transactions) {
      const day = transactionDateKey(item.date);
      if (!day || day < start || day > end) continue;
      found[isIncoming(item) ? "in" : "out"].push({ item, day });
    }
    const compare = (a: Row, b: Row) => b.day.localeCompare(a.day) || b.item.date.localeCompare(a.item.date);
    found.in.sort(compare); found.out.sort(compare);
    return found;
  }, [transactions, start, end]);
  const balance = (confirmedCents(selected.in) - confirmedCents(selected.out)) / 100;
  const balanceTone = balance > 0 ? "positive" : balance < 0 ? "negative" : "neutral";
  return <section className={css.shell} aria-labelledby={heading}>
    <header className={css.heading}>
      <div><h2 id={heading}>Transações</h2><p>Confira todas as entradas e saídas registradas no período.</p></div>
      {onAdd && <button type="button" className={css.add} onClick={onAdd}><Plus size={16} aria-hidden="true"/> Nova transação</button>}
    </header>
    <div className={css.controls} role="group" aria-label="Período das transações">
      {periods.map(v => <button key={v.id} type="button" aria-pressed={v.id === period} data-fin-sound="switch" onClick={() => setPeriod(v.id)}>{v.label}</button>)}
    </div>
    {period === "custom" && <div className={css.dateInputs}>
      <label>Data inicial<input type="date" value={custom.start} onChange={e => setCustom(old => ({...old, start: e.target.value}))} /></label>
      <label>Data final<input type="date" value={custom.end} onChange={e => setCustom(old => ({...old, end: e.target.value}))} /></label>
    </div>}
    {range ? <>
      <p className={css.range} role="status"><CalendarDays size={15} aria-hidden="true"/>{range.start === range.end ? formatDay(range.start) : `${formatDay(range.start)} a ${formatDay(range.end)}`}</p>
      <section className={css.periodBalance} data-tone={balanceTone} aria-label="Saldo do período">
        <div className={css.balanceLabel}>
          <span className={css.balanceIcon}><Wallet size={18} aria-hidden="true"/></span>
          <div><h3>Saldo do período</h3><p>Entradas menos saídas, sem contar pendências.</p></div>
        </div>
        <strong aria-live="polite">{balance > 0 ? "+" : ""}{brl.format(balance)}</strong>
      </section>
      <div className={css.columns}>
        <TransactionColumn key={`in/${key}`} title="Entradas" incoming rows={selected.in} onExplainPending={onExplainPending} onChangeMethod={onChangeMethod} />
        <TransactionColumn key={`out/${key}`} title="Saídas" incoming={false} rows={selected.out} onExplainPending={onExplainPending} onChangeMethod={onChangeMethod} />
      </div>
    </> : <p className={css.empty} role="status">Escolha datas válidas. A data inicial não pode ser posterior à final.</p>}
  </section>;
}
