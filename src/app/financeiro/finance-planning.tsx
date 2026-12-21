"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownRight, CalendarDays, Check, ChevronLeft, ChevronRight, Pencil, Plus, Target, Wallet, X } from "lucide-react";
import type { Transaction } from "@/lib/data";
import { todayLocalISO } from "@/lib/date-utils";
import { SpendingChart } from "./finance-dashboard";
import { FinanceGoals, type Goal } from "./finance-goals";
import { estimateMonthlyIncome } from "./finance-income";
import dashboard from "./finance-dashboard.module.css";
import style from "./finance-planning.module.css";
import {
  aboveLimit, allocationLabel, forecast, MAX_MONEY, moveMonth, sameExpenseName, SCHEDULES, validDate, VARIABLE_CATEGORIES,
  type AllocationTone, type FinancePlan, type FixedExpense, type PlanPayment, type VariableLimit,
} from "./finance-plan-model";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dateTitle = new Intl.DateTimeFormat("pt-BR", { month:"long", year:"numeric", timeZone:"UTC" });
const number = (value: FormDataEntryValue | null) => value === null || String(value).trim()==="" ? null : Number(value);
const dmy = (value: string) => value.slice(8, 10)+"/"+value.slice(5,7);
const money = (value:number|null) => value===null ? "Sem limite" : brl.format(value);
const motionProps = { initial:{opacity:0,y:-6,scale:.99}, animate:{opacity:1,y:0,scale:1}, exit:{opacity:0,y:-4,scale:.99}, transition:{duration:.2} };

type Editor = {kind:"fixed"; item?:FixedExpense} | {kind:"variable"; item?:VariableLimit; allocation?:AllocationTone} | {kind:"payment"; item:FixedExpense; due:string; paid?:PlanPayment};
type Props = { plan:FinancePlan; transactions:Transaction[]; onSave:(next:FinancePlan)=>boolean; example:boolean; demoGoals:Goal[]; onDemoChange:(goals:Goal[])=>void; onGoalSuccess:()=>void };

function Form({ editor, today, plan, categories, onSave, onClose }: {
  editor:Editor; today:string; plan:FinancePlan; categories:string[];
  onSave:(next:FinancePlan)=>boolean; onClose:()=>void;
}) {
  const ref = useId();
  const [error, setError] = useState("");
  const [mode,setMode] = useState(editor.kind==="fixed" ? editor.item?.mode ?? "constant" : "constant");
  const [kind,setKind] = useState(editor.kind==="fixed" ? editor.item?.kind ?? "subscription" : "subscription");
  const submit = (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = editor.kind==="variable"&&editor.allocation ? editor.item?.name??"" : String(data.get("name")??"").trim();
    let next:FinancePlan;
    if (editor.kind==="fixed") {
      const category = String(data.get("category")??"").trim();
      const schedule = data.get("schedule");
      const anchor = data.get("anchor");
      const estimate = number(data.get("estimate"));
      const ceiling = number(data.get("ceiling"));
      const percent = number(data.get("percent"));
      if (!name || !category || !validDate(anchor) || !SCHEDULES.some(s=>s===schedule) ||
        estimate===null || !Number.isFinite(estimate) || estimate<0 || estimate>MAX_MONEY ||
        (ceiling!==null && (!Number.isFinite(ceiling)||ceiling<0||ceiling>MAX_MONEY)) ||
        (percent!==null && (!Number.isFinite(percent)||percent<0||percent>100))) {
        setError("Confira o nome, o vencimento e os valores preenchidos."); return;
      }
      if (allocationLabel(category) || allocationLabel(name)) {
        setError("Configure reserva e investimentos em Aportes, fora dos gastos fixos."); return;
      }
      if (ceiling!==null && ceiling<estimate) {
        setError("O teto por cobrança deve ser igual ou maior que o valor previsto."); return;
      }
      if (plan.fixed.some(item=>item.id!==editor.item?.id && sameExpenseName(item.name,name))) {
        setError("Já existe um gasto fixo com esse nome. Edite o cadastro existente."); return;
      }
      const item:FixedExpense = { id:editor.item?.id ?? crypto.randomUUID(), name,category,kind,mode,schedule:schedule as FixedExpense["schedule"],anchor,estimate,ceiling,percent };
      next={...plan,fixed:editor.item?plan.fixed.map(x=>x.id===item.id?item:x):[...plan.fixed,item]};
    } else if (editor.kind==="variable") {
      const percent=number(data.get("percent"));
      if (!name || percent===null || !Number.isFinite(percent)||percent<0||percent>100) {
        setError("Preencha a categoria e um percentual de 0 a 100."); return;
      }
      if (!editor.allocation && allocationLabel(name)) {
        setError("Configure reserva e investimentos na seção Aportes, fora dos gastos variáveis."); return;
      }
      if (plan.variable.some(item=>item.id!==editor.item?.id && sameExpenseName(item.name,name))) {
        setError("Esse limite de categoria já existe. Edite o cadastro existente."); return;
      }
      const item:VariableLimit={id:editor.item?.id ?? crypto.randomUUID(),name,percent};
      next={...plan,variable:plan.variable.some(x=>x.id===item.id)?plan.variable.map(x=>x.id===item.id?item:x):[...plan.variable,item]};
    } else {
      const date=data.get("date"), amount=number(data.get("amount"));
      if (!validDate(date) || date>today || amount===null || !Number.isFinite(amount)||amount<0||amount>MAX_MONEY) {
        setError("Informe um valor válido e uma data de pagamento até hoje."); return;
      }
      next={...plan,payments:[...plan.payments.filter(p=>p.itemId!==editor.item.id||p.due!==editor.due),
        {itemId:editor.item.id,due:editor.due,date,amount}]};
    }
    if (onSave(next)) onClose(); else setError("Não consegui salvar. Seus registros anteriores foram mantidos.");
  };
  const title=editor.kind==="fixed" ? editor.item?"Editar gasto fixo":"Adicionar gasto fixo" :
    editor.kind==="variable" ? editor.allocation?`Configurar ${editor.item?.name}`:editor.item?"Editar limite variável":"Adicionar limite variável" : editor.paid?"Editar pagamento":"Registrar pagamento";
  return (
    <motion.form {...motionProps} id={ref} onSubmit={submit}
      onKeyDown={e=>{if(e.key==="Escape")onClose();}} className={style.editor}>
      <div className={style.editorHead}><h3>{title}</h3><button type="button" aria-label="Fechar formulário" data-fin-sound="close" onClick={onClose}><X size={18}/></button></div>
      {editor.kind==="fixed" && <div className={style.fieldGrid}>
        <label>Nome<input name="name" autoFocus required maxLength={120} defaultValue={editor.item?.name} placeholder="Ex.: internet, energia"/></label>
        <label>Categoria<input name="category" list={ref+"-categories"} required maxLength={120} defaultValue={editor.item?.category} placeholder="Ex.: Moradia"/></label>
        <label>Tipo de gasto<select value={kind} onChange={e=>setKind(e.target.value as FixedExpense["kind"])}><option value="subscription">Assinatura</option><option value="bill">Conta recorrente</option></select></label>
        <label>Como é o valor?<select value={mode} onChange={e=>setMode(e.target.value as FixedExpense["mode"])}><option value="constant">Valor fixo</option><option value="variable">Valor variável</option></select></label>
        <label>Frequência<select name="schedule" defaultValue={editor.item?.schedule??"Mensal"}>{SCHEDULES.map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Vencimento de referência<input name="anchor" type="date" min="1900-01-01" max="2199-12-31" required defaultValue={editor.item?.anchor??today}/></label>
        <label>{mode==="variable"?"Estimativa por cobrança (R$)":"Valor por cobrança (R$)"}<input name="estimate" required type="number" min="0" max={MAX_MONEY} step=".01" defaultValue={editor.item?.estimate} placeholder="0,00"/></label>
        <label>Teto por cobrança (R$)<input name="ceiling" type="number" min="0" max={MAX_MONEY} step=".01" defaultValue={editor.item?.ceiling??undefined} placeholder="Opcional"/></label>
        <label>Limite mensal (% da renda)<input name="percent" type="number" min="0" max="100" step=".01" defaultValue={editor.item?.percent??undefined} placeholder="Opcional"/></label>
        <p className={style.help}>A estimativa entra no previsto. O teto é separado, para sinalizar quando passar do valor.</p>
      </div>}
      {editor.kind==="variable" && <div className={style.fieldGrid}>
        {!editor.allocation && <label>Categoria<input name="name" list={ref+"-categories"} autoFocus required maxLength={120} defaultValue={editor.item?.name} placeholder="Ex.: Alimentação"/></label>}
        <label>{editor.allocation?"Meta de aporte (% da renda)":"Limite mensal (% da renda)"}<input name="percent" autoFocus={!!editor.allocation} required type="number" min="0" max="100" step=".01" defaultValue={editor.item?.percent} placeholder="Ex.: 15"/></label>
        <p className={style.help}>{editor.allocation?"O percentual projeta o aporte mensal. Só entra no realizado o aporte que você lançar.":"O gasto vem dos lançamentos variáveis dessa categoria. A renda estimada converte o percentual em reais."}</p>
      </div>}
      {editor.kind==="payment" && <div className={style.fieldGrid}>
        <p className={style.help}>{editor.item.name} · vencimento {dmy(editor.due)}</p>
        <label>Valor pago (R$)<input name="amount" autoFocus required type="number" min="0" max={MAX_MONEY} step=".01" defaultValue={editor.paid?.amount??editor.item.estimate}/></label>
        <label>Data do pagamento<input name="date" required type="date" max={today} defaultValue={editor.paid?.date??(editor.due<=today?editor.due:today)}/></label>
        <p className={style.help}>Este registro é do Planejamento. Não cria outra transação na Visão Geral.</p>
      </div>}
      <datalist id={ref+"-categories"}>{categories.map(c=><option key={c} value={c}/>)}</datalist>
      {!!error && <p role="alert" className={style.warning}>{error}</p>}
      <div className={style.formButtons}>
        {editor.kind==="payment" && editor.paid && <button type="button" className={style.secondary} onClick={()=>{
          if(onSave({...plan,payments:plan.payments.filter(p=>p.itemId!==editor.item.id||p.due!==editor.due)})) onClose();
          else setError("Não consegui desfazer o pagamento.");
        }}>Desfazer pagamento</button>}
        <button type="button" className={style.secondary} data-fin-sound="close" onClick={onClose}>Cancelar</button>
        <button type="submit" className={style.primary}>{editor.kind==="payment"?"Salvar pagamento":"Salvar"}</button>
      </div>
    </motion.form>
  );
}

const displayPct = (value:number) => new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2}).format(value)+"%";

function Meter({value,limit,tone,reference}:{value:number;limit:number|null;tone?:AllocationTone;reference?:number}) {
  if (limit===null && reference===undefined) return null;
  const over=!tone && aboveLimit(value,limit);
  const denominator=reference??limit??0;
  const progress=denominator===0?(value>0?100:0):Math.min(100,Math.max(0,value/denominator*100));
  return <span className={style.meter} aria-hidden="true" data-over={over} data-allocation={tone}><i style={{width:`${progress}%`}}/></span>;
}

export function FinancePlanning({ plan, transactions, onSave, example, demoGoals, onDemoChange, onGoalSuccess }: Props) {
  const today = todayLocalISO();
  const current = today.slice(0,7);
  const [month,setMonth] = useState(current);
  const [editor,setEditor] = useState<Editor|null>(null);
  const result = useMemo(()=>forecast(plan,transactions,month,today),[plan,transactions,month,today]);
  const [y,m]=month.split("-").map(Number);
  const label=dateTitle.format(new Date(Date.UTC(y,m-1,1)));
  const total=result.totalFixed+result.totalVariable;
  const planTotal=result.projected+result.variableLimits;
  const categories=[...new Set([...VARIABLE_CATEGORIES,...plan.variable.map(v=>v.name),...plan.fixed.map(v=>v.category)])];
  const chartData: [string,number][] = [["Fixos",result.totalFixed],["Variáveis",result.totalVariable]].filter((item):item is [string,number]=>typeof item[1]==="number"&&item[1]>0);
  const changeMonth=(next:string)=>{setMonth(next);setEditor(null);};
  return (
    <div className={`${dashboard.dashboard} ${style.planning}`}>
      <section className={style.hero} aria-label="Resumo do planejamento">
        <div className={style.head}>
          <div><span className={style.kicker}><CalendarDays size={14}/> Planejamento</span><h2>Planejamento do mês</h2><p>Recorrências, gastos por categoria e limites em um só lugar.</p></div>
          <div className={style.monthControls}>
            <button type="button" aria-label="Mês anterior" onClick={()=>changeMonth(moveMonth(month,-1))}><ChevronLeft size={18}/></button>
            <strong aria-live="polite">{label}</strong>
            <button type="button" aria-label="Próximo mês" onClick={()=>changeMonth(moveMonth(month,1))}><ChevronRight size={18}/></button>
            {month!==current && <button type="button" onClick={()=>changeMonth(current)}>Hoje</button>}
          </div>
        </div>
        <div className={style.overview}>
          <div data-summary="income"><Wallet size={18}/><span>Renda estimada</span><strong>{result.income?brl.format(result.income.value):"Sem histórico"}</strong><small>{result.income?"Média de até 3 meses com receita":"Para converter os limites em reais"}</small></div>
          <div data-summary="fixed"><CalendarDays size={18}/><span>Fixos previstos</span><strong>{brl.format(result.projected)}</strong><small>Pelos vencimentos do mês</small></div>
          <div data-summary="variable"><Target size={18}/><span>Limites variáveis</span><strong>{result.income?brl.format(result.variableLimits):displayPct(result.variablePercent)}</strong><small>{result.income?`${displayPct(result.variablePercent)} da renda estimada`:"Percentual configurado"}</small></div>
          <div data-summary="spent"><ArrowDownRight size={18}/><span>Já gasto</span><strong>{brl.format(total)}</strong><small>Fixos pagos + variáveis lançados</small></div>
        </div>
        <nav className={style.shortcuts} aria-label="Atalhos do planejamento">
          <a href="#fixos">Gastos fixos</a><a href="#variaveis">Gastos variáveis</a><a href="#aportes">Aportes</a><a href="#metas">Metas financeiras</a>
        </nav>
        {result.variablePercent>100.005 && <p className={style.warning}>Os limites dos gastos variáveis somam {displayPct(result.variablePercent)} da renda.</p>}
      </section>

      <div className={style.middle}>
        <section className={style.panel}><h3>Distribuição dos gastos</h3><p className={style.help}>Fixos e variáveis realizados no mês.</p>
          <SpendingChart key={month} categories={chartData}/>
        </section>
        <section className={style.panel}><h3>Previsto x realizado</h3><p className={style.help}>Veja quanto do que planejou já foi gasto.</p>
          <div className={style.comparison}>
            <div><div><span>Fixos</span><strong>{brl.format(result.totalFixed)} de {brl.format(result.projected)} previstos</strong></div><Meter value={result.totalFixed} limit={result.projected}/></div>
            <div><div><span>Variáveis</span><strong>{brl.format(result.totalVariable)}{result.income?` de ${brl.format(result.variableLimits)} de limite`:" realizados"}</strong></div><Meter value={result.totalVariable} limit={result.income?result.variableLimits:null}/></div>
            {result.allocations.map(({tone,item,spent,limit})=><div key={tone} data-allocation={tone}>
              <div><span className={style.allocationLabel}>{item.name}</span><strong>{brl.format(spent)} aportados{limit!==null?` de ${brl.format(limit)} previstos`:""}</strong></div>
              <Meter value={spent} limit={limit} tone={tone} reference={limit===null?Math.max(spent,...result.allocations.map(a=>a.spent)):undefined}/>
            </div>)}
          </div>
          <p className={style.help}>{result.income?`Fixos previstos + limites variáveis: ${brl.format(planTotal)}.`:"Sem histórico suficiente para converter os percentuais em reais."}</p>
          {(result.unassignedFixed>0||result.unassignedVariable>0) && <p className={style.help}>Gastos sem item ou limite correspondente: {brl.format(result.unassignedFixed+result.unassignedVariable)}. Já entram no realizado.</p>}
        </section>
      </div>

      <section id="fixos" className={style.panel}>
        <div className={style.sectionHead}><div><h3>Gastos fixos e assinaturas</h3><p className={style.help}>Cobranças recorrentes podem ter valor fixo ou variável.</p></div>
          <button type="button" className={style.primary} onClick={()=>setEditor(v=>v?.kind==="fixed"&&!v.item?null:{kind:"fixed"})}><Plus size={17}/> Adicionar gasto fixo</button>
        </div>
        <AnimatePresence initial={false}>{editor?.kind==="fixed"&&!editor.item && <Form key="new-fixed" {...{editor,today,plan,categories,onSave}} onClose={()=>setEditor(null)}/>}</AnimatePresence>
        {result.fixed.length===0 && <p className={style.empty}>Nenhum gasto fixo cadastrado.</p>}
        <ul className={style.entries}>{result.fixed.map(row=>{
          const {item,due,projected,realized,limit,invoiceExceeded}=row;
          const exceeded=aboveLimit(realized,limit)||invoiceExceeded;
          return <motion.li layout="position" className={style.entry} key={item.id}>
            <div className={style.entryMain}><div><strong>{item.name}</strong><small>{item.kind==="subscription"?"Assinatura":"Conta recorrente"} · {item.schedule} · {item.mode==="variable"?"valor variável":"valor fixo"}</small></div>
              <div className={style.amount}><strong>{brl.format(projected)} previsto</strong><small>{brl.format(realized)} pago</small></div>
              <button type="button" className={style.icon} aria-label={`Editar ${item.name}`} onClick={()=>setEditor({kind:"fixed",item})}><Pencil size={16}/></button>
            </div>
            <div className={style.thresholds}>
              <span>{brl.format(item.estimate)} {item.mode==="constant"?"por cobrança":"estimado por cobrança"}</span>
              {item.ceiling!==null&&<span>Teto por cobrança: {brl.format(item.ceiling)}</span>}
              {item.percent!==null&&<span>Limite sobre a renda: {displayPct(item.percent)}</span>}
              {limit!==null&&<span>Limite do mês: {brl.format(limit)}</span>}
              {exceeded&&<b className={style.exceeded}>Acima do limite</b>}
              {!exceeded&&aboveLimit(projected,limit)&&<b className={style.warningPill}>Previsto acima do limite</b>}
            </div>
            <Meter value={realized} limit={limit}/>
            {!!due.length ? <div className={style.dueList}>{due.map(date=>{
              const paid=plan.payments.find(p=>p.itemId===item.id&&p.due===date);
              return <button type="button" key={date} className={style.due} data-paid={!!paid}
                aria-label={`${paid?"Editar pagamento":"Registrar pagamento"} de ${item.name} em ${dmy(date)}`}
                onClick={()=>setEditor({kind:"payment",item,due:date,paid})}>{paid?<Check size={14}/>:<CalendarDays size={14}/>}
                {dmy(date)} · {paid?`Pago · ${brl.format(paid.amount)}`:"Registrar pagamento"}
              </button>;
            })}</div>:<p className={style.help}>Sem vencimento neste mês.</p>}
            <AnimatePresence initial={false}>{((editor?.kind==="fixed"&&editor.item?.id===item.id)||(editor?.kind==="payment"&&editor.item.id===item.id)) &&
              <Form key={editor.kind==="payment"?editor.due:"edit-fixed"} {...{editor,today,plan,categories,onSave}} onClose={()=>setEditor(null)}/>}</AnimatePresence>
          </motion.li>;
        })}</ul>
      </section>

      <section id="variaveis" className={style.panel}>
        <div className={style.sectionHead}><div><h3>Gastos variáveis por categoria</h3><p className={style.help}>Limites mensais como percentual da renda estimada.</p></div>
          <button type="button" className={style.primary} onClick={()=>setEditor(v=>v?.kind==="variable"&&!v.item?null:{kind:"variable"})}><Plus size={17}/> Adicionar limite variável</button>
        </div>
        <AnimatePresence initial={false}>{editor?.kind==="variable"&&!editor.item && <Form key="new-variable" {...{editor,today,plan,categories,onSave}} onClose={()=>setEditor(null)}/>}</AnimatePresence>
        {result.variable.length===0 && <p className={style.empty}>Nenhum limite variável cadastrado.</p>}
        <ul className={style.entries}>{result.variable.map(({item,spent,limit})=>{
          const over=aboveLimit(spent,limit);
          return <motion.li layout="position" className={style.entry} key={item.id}>
            <div className={style.entryMain}><div><strong>{item.name}</strong><small>{displayPct(item.percent)} da renda estimada</small></div>
              <div className={style.amount}><strong>{brl.format(spent)} gasto</strong><small>{limit===null?"Limite em reais indisponível":`Limite: ${money(limit)}`}</small></div>
              <button type="button" className={style.icon} aria-label={`Editar limite de ${item.name}`} onClick={()=>setEditor({kind:"variable",item})}><Pencil size={16}/></button>
            </div>
            <Meter value={spent} limit={limit}/>
            {over&&<span className={style.exceeded}>{brl.format(spent-limit!)} acima do limite</span>}
            <AnimatePresence initial={false}>{editor?.kind==="variable"&&!editor.allocation&&editor.item?.id===item.id &&
              <Form key="edit-variable" {...{editor,today,plan,categories,onSave}} onClose={()=>setEditor(null)}/>}</AnimatePresence>
          </motion.li>;
        })}</ul>
      </section>
      <section id="aportes" className={style.panel}>
        <div className={style.sectionHead}><div><h3>Aportes: reserva e investimentos</h3><p className={style.help}>São destinações do seu dinheiro, não gastos. Registre os aportes em Transações ou Investimentos.</p></div></div>
        <ul className={style.entries}>{result.allocations.map(({tone,item,spent,limit,configured})=><li key={tone} data-allocation={tone} className={style.entry}>
          <div className={style.entryMain}><div><strong className={style.allocationLabel}>{item.name}</strong><small>{configured?`${displayPct(item.percent)} da renda estimada`:"Percentual ainda não configurado"}</small></div><div className={style.amount}><strong>{brl.format(spent)} aportados</strong><small>{limit===null?"Sem projeção em reais":`${brl.format(limit)} previstos`}</small></div>
            <button type="button" className={style.icon} aria-label={`Configurar ${item.name}`} onClick={()=>setEditor({kind:"variable",item,allocation:tone})}><Pencil size={16}/></button>
          </div>
          <Meter value={spent} limit={limit} tone={tone}/>
          <AnimatePresence initial={false}>{editor?.kind==="variable"&&editor.allocation===tone&&<Form key={tone} {...{editor,today,plan,categories,onSave}} onClose={()=>setEditor(null)}/>}</AnimatePresence>
        </li>)}</ul>
      </section>
      <div id="metas"><FinanceGoals example={example} income={estimateMonthlyIncome(transactions,today)?.value??null} demoGoals={demoGoals} onDemoChange={onDemoChange} onSuccess={onGoalSuccess}/></div>
    </div>
  );
}
