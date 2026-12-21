"use client";

import { useMemo } from "react";
import { ArrowUpRight, CircleAlert, Clock3, Compass, Gauge, PieChart, Wallet } from "lucide-react";
import type { Transaction } from "@/lib/data";
import { todayLocalISO } from "@/lib/date-utils";
import { aboveLimit, allocationKind, forecast, sameExpenseName, type FinancePlan } from "./finance-plan-model";
import css from "./finance-priorities.module.css";

const brl = new Intl.NumberFormat("pt-BR", { style:"currency", currency:"BRL" });
const pct = new Intl.NumberFormat("pt-BR", { style:"percent",maximumFractionDigits:1 });
const variants = {
  over:{label:"Acima do limite",Icon:CircleAlert,sort:0},
  near:{label:"Perto do limite",Icon:Gauge,sort:1},
  planned:{label:"Previsto acima do limite",Icon:Clock3,sort:2},
  share:{label:"Peso na renda",Icon:PieChart,sort:3},
} as const;
type Tone = keyof typeof variants;
type Insight = { id:string; title:string; detail:string; tone:Tone; weight:number };

function derivePriorities(plan: FinancePlan, transactions: Transaction[], today: string):Insight[] {
  const month=today.slice(0,7);
  const result=forecast(plan,transactions,month,today);
  const income=result.income?.value;
  const insights:Insight[]=[];
  const hasNear=(spent:number,limit:number|null) => limit!==null && limit>0 && spent/limit>=.80;
  for(const row of result.fixed){
    const {item,limit,projected,realized,invoiceExceeded}=row;
    const base={id:`fixed-${item.id}`,title:item.name};
    if(aboveLimit(realized,limit) && limit!==null) {
      insights.push({...base,tone:"over",weight:realized-limit,detail:`${brl.format(realized-limit)} acima do limite mensal. Vale revisar a próxima cobrança.`});
    } else if(invoiceExceeded && item.ceiling!==null) {
      insights.push({...base,tone:"over",weight:item.ceiling,detail:`Uma cobrança passou do teto de ${brl.format(item.ceiling)}.`});
    } else if(hasNear(realized,limit) && limit!==null) {
      insights.push({...base,tone:"near",weight:realized/limit,detail:`Usou ${pct.format(realized/limit)} do limite. Restam ${brl.format(Math.max(0,limit-realized))} neste mês.`});
    } else if(aboveLimit(projected,limit) && limit!==null) {
      insights.push({...base,tone:"planned",weight:projected-limit,detail:`As cobranças previstas passam ${brl.format(projected-limit)} do limite mensal.`});
    } else if(income && realized/income>=.10) {
      insights.push({...base,tone:"share",weight:realized/income,detail:`${pct.format(realized/income)} da renda mensal estimada já foi para esse gasto fixo.`});
    }
  }
  for(const {item,spent,limit} of result.variable){
    const base={id:`variable-${item.id}`,title:item.name};
    if(aboveLimit(spent,limit) && limit!==null) {
      insights.push({...base,tone:"over",weight:spent-limit,detail:`${brl.format(spent-limit)} acima do limite. Vale segurar os próximos gastos nessa categoria.`});
    } else if(hasNear(spent,limit) && limit!==null) {
      insights.push({...base,tone:"near",weight:spent/limit,detail:`Usou ${pct.format(spent/limit)} do limite. Restam ${brl.format(Math.max(0,limit-spent))} neste mês.`});
    } else if(income && spent/income>=.10) {
      insights.push({...base,tone:"share",weight:spent/income,detail:`Essa categoria já usou ${pct.format(spent/income)} da renda mensal estimada.`});
    }
  }
  if(income){
    const heavy=transactions.filter(tx => !tx.pending && tx.date.startsWith(month+"-") && tx.date.slice(0,10)<=today &&
      (tx.type==="Gasto fixo"||tx.type==="Gasto variável") && !allocationKind(tx) && Number.isFinite(tx.value) && tx.value/income>=.10)
      .sort((a,b)=>b.value-a.value);
    for(const tx of heavy){
      if(insights.some(x=>sameExpenseName(x.title,tx.name)||(tx.category&&sameExpenseName(x.title,tx.category))))continue;
      insights.push({id:`tx-${tx.id}`,title:tx.name,tone:"share",weight:tx.value/income,detail:`Esse lançamento sozinho representa ${pct.format(tx.value/income)} da renda mensal estimada.`});
    }
  }
  return insights.sort((a,b)=>variants[a.tone].sort-variants[b.tone].sort||b.weight-a.weight).slice(0,5);
}

export function FinancePriorities({plan,transactions,onOpen}:{
  plan:FinancePlan|null;transactions:Transaction[];onOpen:()=>void;
}) {
  const today=todayLocalISO();
  const items=useMemo(()=>plan?derivePriorities(plan,transactions,today):[],[plan,transactions,today]);
  return <>
    <div className={css.head}><h2><Compass size={17} aria-hidden="true"/> Prioridades</h2>
      <button type="button" data-fin-sound="switch" onClick={onOpen}>Ver planejamento <ArrowUpRight size={13} aria-hidden="true"/></button>
    </div>
    <p className={css.period}>Com base neste mês</p>
    {items.length ? <ul className={css.list} aria-label="Prioridades financeiras do mês">{items.map(item=>{
      const {label,Icon}=variants[item.tone];
      return <li key={item.id} data-priority-tone={item.tone}>
        <span className={css.icon}><Icon size={15} aria-hidden="true"/></span>
        <div className={css.copy}><span className={css.tone}>{label}</span><strong>{item.title}</strong><small>{item.detail}</small></div>
      </li>;
    })}</ul> : <p className={css.empty}><Wallet size={18} aria-hidden="true"/>{plan?"Nenhuma prioridade pelos gastos e limites registrados.":"Prioridades indisponíveis sem o planejamento."}</p>}
  </>;
}
