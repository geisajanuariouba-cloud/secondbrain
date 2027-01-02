"use client";
import {useHealthReducedMotion} from "@/lib/use-health-motion";

import { useMemo, useState, useEffect, useId } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Droplets, Plus, ChevronLeft, ChevronRight, CalendarDays, GlassWater, History, X, Check, Waves } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { todayLocalISO } from "@/lib/date-utils";
import { WATER_GOAL_ML, readWaterDay, writeWaterDay, addWaterPortion, adjustWaterPortion, storedHealthDates, healthDates, shiftHealthDate, type HealthPeriod, type WaterDay } from "@/lib/health-water";

const periods: { id: HealthPeriod; label: string }[] = [{id:"day",label:"Dia"},{id:"week",label:"Semana"},{id:"month",label:"Mês"},{id:"year",label:"Ano"},{id:"all",label:"Tudo"}];
const fmt = (ml: number) => new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2}).format(ml>=1000?ml/1000:ml)+(ml>=1000?" L":" ml");
const emptyDay = (date: string): WaterDay => ({date, entries:[], totalMl:0, recorded:false});
const shortDate=(date:string)=>new Date(date+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"});
function LiquidGlass({ratio, large=false}:{ratio:number;large?:boolean}) {
  const id=useId().replace(/:/g,""), reduced=useHealthReducedMotion();
  const liquidY=88-72*Math.min(1,Math.max(0,ratio));
  return <svg viewBox="0 0 78 106" aria-hidden="true" className={large?"w-[min(34vw,154px)] drop-shadow-xl":"h-[70px] w-[55px] max-w-full"}>
    <defs>
      <clipPath id={id+"clip"}><path d="M10 8 H68 L60 92 Q58 99 49 99 H29 Q20 99 18 92 Z"/></clipPath>
      <linearGradient id={id+"water"} x1="0" y1="0" x2=".5" y2="1"><stop stopColor="#a8edff"/><stop offset=".35" stopColor="#79d7ff"/><stop offset="1" stopColor="#247dc8"/></linearGradient>
      <linearGradient id={id+"shine"}><stop stopColor="#fff" stopOpacity=".26"/><stop offset=".35" stopColor="#fff" stopOpacity="0"/><stop offset=".63" stopColor="#fff" stopOpacity="0"/><stop offset=".9" stopColor="#fff" stopOpacity=".3"/></linearGradient>
    </defs>
    <path d="M10 8 H68 L60 92 Q58 99 49 99 H29 Q20 99 18 92 Z" fill="currentColor" opacity=".08"/>
    <g clipPath={"url(#"+id+"clip)"}>
      {ratio>0&&<motion.g initial={false} animate={{y:liquidY}} transition={reduced?{duration:0}:{type:"spring",stiffness:90,damping:18}}>
        <motion.path d="M-20 0 Q0 -5 20 0 T60 0 T100 0 V105 H-20Z" fill={"url(#"+id+"water)"} animate={reduced?undefined:{x:[-5,5,-5]}} transition={{duration:3.8,repeat:Infinity,ease:"easeInOut"}}/>
        <circle cx="34" cy="14" r="2" fill="#fff" opacity=".5"/><circle cx="51" cy="28" r="1.5" fill="#fff" opacity=".7"/>
      </motion.g>}
      <path fill={"url(#"+id+"shine)"} d="M10 8H68L60 99H18Z"/>
      {[25,45,65,85].map(y=><path key={y} d={"M52 "+y+" h7"} stroke="currentColor" opacity=".18" strokeWidth="1.2"/>)}
    </g>
    <path d="M10 8 H68 L60 92 Q58 99 49 99 H29 Q20 99 18 92 Z" fill="none" stroke="currentColor" opacity=".45" strokeWidth="1.4"/>
    <ellipse cx="39" cy="8" rx="29" ry="3" fill="none" stroke="currentColor" opacity=".55" strokeWidth="1"/>
  </svg>;
}
export default function AguaContent() {
  const [date,setDate]=useState("");
  const [period,setPeriod]=useState<HealthPeriod>("week");
  const [revision,setRevision]=useState(0);
  const [custom,setCustom]=useState("");
  const [editing,setEditing]=useState<string|null>(null);
  const [error,setError]=useState("");
  const reduced=useHealthReducedMotion();
  useEffect(()=>{
    setDate(todayLocalISO());
    const refresh=()=>setRevision(v=>v+1);
    window.addEventListener("storage",refresh);window.addEventListener("health-data-change",refresh);window.addEventListener("focus",refresh);
    return()=>{window.removeEventListener("storage",refresh);window.removeEventListener("health-data-change",refresh);window.removeEventListener("focus",refresh)};
  },[]);
  const today=todayLocalISO();
  const day=useMemo(()=>date?readWaterDay(date):emptyDay(""),[date,revision]);
  const history=useMemo(()=>{
    if(!date)return [];
    const keys=storedHealthDates(["agua-","health-water-"]);
    return healthDates(period,date,keys[0]).map(d=>readWaterDay(d));
  },[date,period,revision]);
  const recorded=history.filter(d=>d.recorded);
  const mean=recorded.length?Math.round(recorded.reduce((acc,d)=>acc+d.totalMl,0)/recorded.length):null;
  const total=recorded.reduce((acc,d)=>acc+d.totalMl,0);
  const chart=useMemo(()=>{
    if(history.length<=31)return history.map(d=>({date:d.date,label:shortDate(d.date),amount:d.totalMl,recorded:d.recorded,count:d.recorded?1:0}));
    const grouped=new Map<string,{sum:number;count:number;date:string}>();
    const byYear=history.length>366*2;
    for(const d of history){const key=d.date.slice(0,byYear?4:7);const row=grouped.get(key)??{sum:0,count:0,date:d.date};if(d.recorded){row.sum+=d.totalMl;row.count++}row.date=d.date;grouped.set(key,row)}
    return [...grouped].map(([k,g])=>({date:g.date,label:k.length===4?k:new Date(k+"-01T12:00:00").toLocaleDateString("pt-BR",{month:"short"}),amount:g.count?Math.round(g.sum/g.count):0,recorded:g.count>0,count:g.count}));
  },[history]);
  const max=Math.max(WATER_GOAL_ML,...chart.map(c=>c.amount));
  const pct=Math.round(day.totalMl/WATER_GOAL_ML*100);
  function commit(next:WaterDay){
    if(!next.date||!writeWaterDay(next)){setError("Não foi possível salvar. Tente novamente.");return false}
    setRevision(i=>i+1);setError("");return true;
  }
  function add(ml:number){
    if(!date||!Number.isInteger(ml)||ml<=0||ml>5000){setError("Informe uma porção válida em ml.");return}
    if(commit(addWaterPortion(readWaterDay(date),ml))){setCustom("");setEditing(null)}
  }
  return <div className="space-y-6">
    <PageHeader headingLevel={2} title="Hidratação" subtitle="Seu diário de água" icon={<Droplets size={24}/>} accent="var(--c-blue)"/>
    <div className="grid gap-4 xl:grid-cols-[1.08fr_1fr]">
      <section className="relative isolate overflow-hidden rounded-[28px] bg-[#12283d] p-5 text-[#e3f5ff] shadow-[0_12px_40px_-22px_#006abc] sm:p-7" aria-label="Registro de água">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_20%,#32668c_0%,transparent_52%),linear-gradient(140deg,#203e56,#102538_65%)]"/>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-medium tracking-wide text-[#b6d7eb]"><Waves size={17}/> {date===today?"Hidratação de hoje":date?shortDate(date):"Carregando…"}</div>
          <div className="flex items-center gap-1 rounded-full bg-white/10 px-1 py-1">
            <button aria-label="Dia anterior" disabled={!date} onClick={()=>setDate(shiftHealthDate(date,-1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/15 disabled:opacity-40"><ChevronLeft size={17}/></button>
            <label className="relative flex min-h-9 items-center gap-1 px-1 text-xs"><CalendarDays size={15} aria-hidden="true"/><input aria-label="Data do registro de água" type="date" value={date} max={today} onChange={e=>e.target.value&&setDate(e.target.value)} className="w-[122px] bg-transparent text-xs [color-scheme:dark]"/></label>
            <button aria-label="Próximo dia" disabled={!date||date>=today} onClick={()=>setDate(shiftHealthDate(date,1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/15 disabled:opacity-30"><ChevronRight size={17}/></button>
          </div>
        </div>
        <div className="mt-6 flex items-center gap-4 sm:gap-8">
          <motion.div className="min-w-0 flex-1" key={date} initial={{opacity:0,x:-8}} animate={{opacity:1,x:0}} transition={{duration:reduced?0:.25}}>
            <span className="text-xs uppercase tracking-[.24em] text-[#a6c9dd]">Água registrada</span>
            <p className="mt-2 text-5xl font-bold leading-none tracking-tight tabular-nums sm:text-6xl">{fmt(day.totalMl)}</p>
            <p className="mt-2 text-sm text-[#b6d7eb]">Meta pessoal · 2 L</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15"><motion.div className="h-full rounded-full bg-[#8ee7ff]" initial={false} animate={{width:Math.min(100,pct)+"%"}} transition={{duration:reduced?0:.6}}/></div>
            <p className="mt-2 flex items-center gap-2 text-xs text-[#b6d7eb]">{pct}% {day.totalMl>=WATER_GOAL_ML&&<Check size={15} className="text-emerald-300"/>}</p>
          </motion.div>
          <LiquidGlass ratio={day.totalMl/WATER_GOAL_ML} large/>
        </div>
        <div className="mt-6 grid grid-cols-8 gap-0.5 sm:gap-2" aria-label="Oito copos de 250 ml">
          {Array.from({length:8},(_,i)=><div className="flex flex-col items-center" key={i}><LiquidGlass ratio={(day.totalMl-i*250)/250}/><span className="text-[10px] text-[#a6c9dd] hidden sm:block">{(i+1)*250}</span></div>)}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[150,250,500].map(ml=><motion.button whileTap={reduced?undefined:{scale:.95}} key={ml} disabled={!date||date>today} onClick={()=>add(ml)} className="flex min-h-12 items-center justify-center gap-1 rounded-2xl bg-white/[.12] text-sm font-semibold hover:bg-white/20"><Plus size={14}/>{ml} ml</motion.button>)}
        </div>
        <form className="mt-3 flex gap-2" onSubmit={e=>{e.preventDefault();add(Number(custom))}}>
          <label className="flex min-w-0 flex-1 items-center gap-1 rounded-xl bg-black/20 px-3 text-sm"><GlassWater size={15} className="shrink-0"/><input type="number" aria-label="Porção personalizada em ml" value={custom} onChange={e=>setCustom(e.target.value)} min={1} max={5000} step={1} placeholder="Outra porção" className="min-w-0 w-full py-3 bg-transparent outline-none placeholder:text-[#a6c9dd]"/><span>ml</span></label>
          <button disabled={!custom||!date||date>today} className="rounded-xl bg-[#a5e6fd] px-4 text-sm font-bold text-[#163347] disabled:opacity-40">Registrar</button>
        </form>
        {error&&<p className="mt-2 rounded-lg bg-red-900/40 p-2 text-xs" role="alert">{error}</p>}
      </section>
      <section className="rounded-[28px] bg-surface p-5 sm:p-7 shadow-sm ring-1 ring-border/60 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-bold"><History size={18} style={{color:"var(--c-blue)"}}/> Evolução</h3>
          <div className="flex rounded-xl bg-surface-2 p-1 text-xs font-semibold">{periods.map(p=><button key={p.id} onClick={()=>setPeriod(p.id)} aria-pressed={period===p.id} className={`rounded-lg px-2 py-2 transition-colors sm:px-3 ${period===p.id?"bg-surface shadow-sm text-text":"text-text-muted hover:text-text"}`}>{p.label}</button>)}</div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {[{title:"Total registrado",value:fmt(total)},{title:"Média registrada",value:mean===null?"—":fmt(mean)},{title:"Dias com dados",value:String(recorded.length)}].map(k=><div key={k.title} className="min-w-0 rounded-2xl bg-surface-2/70 p-3"><p className="text-xs text-text-muted leading-tight">{k.title}</p><p className="mt-2 text-xl font-bold tracking-tight tabular-nums sm:text-2xl" style={{color:"var(--c-blue)"}}>{k.value}</p></div>)}
        </div>
        <div className="mt-6 relative h-[220px] w-full overflow-x-auto">
          <div className="relative flex h-full min-w-full items-end gap-1 pb-7" style={{minWidth:chart.length>16?chart.length*21:undefined}}>
            <div className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-border-strong" style={{bottom:`calc(28px + (100% - 28px) * ${WATER_GOAL_ML/max})`}}><span className="absolute right-0 -top-5 text-[10px] text-text-muted bg-surface px-1">2 L</span></div>
            {chart.map((d,i)=><button type="button" key={d.date} aria-label={`${d.label}: ${d.recorded?fmt(d.amount):"sem dados"}`} title={`${d.label} · ${d.recorded?fmt(d.amount):"Sem dados"}`} onClick={()=>setDate(d.date)} className="group relative flex h-full min-w-0 flex-1 items-end focus-visible:outline-2">
              <motion.div initial={{height:0}} animate={{height:d.recorded?Math.max(2,d.amount/max*100)+"%":"2px"}} transition={{duration:reduced?0:.45,delay:reduced?0:Math.min(i*.012,.16)}} className="w-full rounded-t-lg group-hover:opacity-80" style={{background:d.recorded?d.amount>=WATER_GOAL_ML?"linear-gradient(#91d9fe,#3086c9)":"linear-gradient(#c1e5f9,#63b3e3)":"var(--border)"}}/>
              {(chart.length<=16||i%5===0)&&<span className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] text-text-muted">{d.label}</span>}
            </button>)}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 text-[11px] text-text-muted"><span className="h-1.5 w-4 rounded bg-[#78c6ee]"/> {chart.length&&history.length>31?"Média por período nos dias com registros":"Volume por dia"} <span className="ml-2 h-1 w-3 rounded bg-border"/> Sem registro</div>
        {recorded.length===0&&<p className="rounded-xl bg-surface-2 px-3 py-2 mt-2 text-xs text-text-muted">Nenhuma ingestão registrada neste período.</p>}
      </section>
    </div>
    <section className="rounded-[24px] bg-surface p-5 shadow-sm ring-1 ring-border/60">
      <h3 className="flex items-center gap-2 font-bold"><GlassWater size={18} style={{color:"var(--c-blue)"}}/> Porções registradas <span className="ml-auto text-sm font-normal text-text-muted">{date?shortDate(date):""}</span></h3>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence initial={false}>{[...day.entries].reverse().map(entry=><motion.div key={entry.id} layout={!reduced} initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} exit={{opacity:0,scale:.95}} className="flex min-h-[66px] items-center gap-3 rounded-2xl bg-surface-2/65 p-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#69b7ed]/15 text-[#3897d5]"><Droplets size={20}/></div>
          <div className="min-w-0 flex-1"><p className="font-bold tabular-nums">{entry.ml<0?"−":""}{fmt(Math.abs(entry.ml))}</p><p className="text-xs text-text-muted">{entry.time?new Date(entry.time).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):entry.source==="legacy"?"Registro anterior":"Ajuste do contador"}</p></div>
          {entry.source==="portion"&&(editing===entry.id?<><button className="text-xs text-error underline" onClick={()=>{const next=adjustWaterPortion(readWaterDay(date),entry.id);commit(next);setEditing(null)}}>Remover</button><button className="grid h-8 w-8 place-items-center rounded-lg" aria-label="Cancelar remoção" onClick={()=>setEditing(null)}><X size={15}/></button></>:<button className="grid h-9 w-9 place-items-center rounded-lg text-text-muted hover:bg-surface" aria-label={"Remover porção de "+entry.ml+" ml"} onClick={()=>setEditing(entry.id)}><X size={15}/></button>)}
        </motion.div>)}</AnimatePresence>
        {day.entries.length===0&&<p className="col-span-full text-sm text-text-muted">As porções que você registrar aparecem aqui.</p>}
      </div>
    </section>
  </div>;
}
