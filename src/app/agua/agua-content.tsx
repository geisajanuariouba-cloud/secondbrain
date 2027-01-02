"use client";
import "./hydration-studio.css";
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
  return <svg viewBox="0 0 78 106" aria-hidden="true" className={large?"w-[min(30vw,120px)]":"h-[58px] w-[42px] max-w-full"}>
    <defs>
      <clipPath id={id+"clip"}><path d="M10 10 Q39 15 68 10 L60 93 Q39 102 18 93 Z"/></clipPath>
      <linearGradient id={id+"water"} x1="0" y1="0" x2="1" y2=".6"><stop stopColor="#78c8ed" stopOpacity=".83"/><stop offset=".32" stopColor="#e0faff" stopOpacity=".6"/><stop offset=".62" stopColor="#4ab2e2" stopOpacity=".8"/><stop offset="1" stopColor="#2786bc" stopOpacity=".88"/></linearGradient>
      <linearGradient id={id+"glass"} x1="0" y1="0" x2="1" y2="0"><stop stopColor="#83c5d7" stopOpacity=".16"/><stop offset=".19" stopColor="#edf9fd" stopOpacity=".64"/><stop offset=".25" stopColor="#a1d3e5" stopOpacity=".1"/><stop offset=".75" stopColor="#9dcedf" stopOpacity=".08"/><stop offset=".92" stopColor="#edf9fd" stopOpacity=".58"/><stop offset="1" stopColor="#71aec9" stopOpacity=".18"/></linearGradient>
      <linearGradient id={id+"rim"} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#c5dfeb"/><stop offset=".5" stopColor="#86a9bd"/><stop offset="1" stopColor="#c5e3ed"/></linearGradient>
    </defs>
    <ellipse cx="39" cy="100" rx="26" ry="3.8" fill="#1d3850" opacity=".13"/>
    <path d="M10 8 H68 L60 92 Q58 99 49 99 H29 Q20 99 18 92 Z" fill={"url(#"+id+"glass)"} stroke={"url(#"+id+"rim)"} strokeWidth="1.2"/>
    <g clipPath={"url(#"+id+"clip)"}>
      {ratio>0&&<motion.g initial={false} animate={{y:liquidY}} transition={reduced?{duration:0}:{type:"spring",stiffness:90,damping:18}}>
        <motion.path d="M-20 0 Q0 -3 20 0 T60 0 T100 0 V105 H-20Z" fill={"url(#"+id+"water)"} animate={reduced?undefined:{x:[-3,3,-3]}} transition={{duration:4.5,repeat:Infinity,ease:"easeInOut"}}/>
        <ellipse cx="39" cy="0" rx="28" ry="3.4" fill="#d5f6ff" opacity=".55"/>
        <circle cx="30" cy="19" r="2.3" fill="none" stroke="#f4ffff" opacity=".7"/><circle cx="52" cy="38" r="1.4" fill="#fff" opacity=".8"/><circle cx="44" cy="13" r="1.1" fill="#fff" opacity=".6"/>
      </motion.g>}
      <path d="M16 12 L24 91 Q24 94 27 94 L22 12 Z" fill="#fff" opacity=".5"/>
      <path d="M61 12 L53 91 Q53 94 50 94 L56 12 Z" fill="#fff" opacity=".35"/>
      {[26,44,63,82].map(y=><path key={y} d={"M51 "+y+" h7"} stroke="#679eb5" opacity=".51" strokeWidth="1"/>)}
    </g>
    <ellipse cx="39" cy="8" rx="29" ry="4.4" fill="none" stroke={"url(#"+id+"rim)"} strokeWidth="1.4"/>
    <ellipse cx="39" cy="9" rx="25" ry="2.6" fill="none" stroke="#fff" opacity=".65" strokeWidth=".7"/>
    <path d="M19 91 Q39 98 59 91 M21 94 Q39 101 57 94" fill="none" stroke="#97bdce" strokeWidth=".8" opacity=".72"/>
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
  return <div className="hydration-studio space-y-4">
    <PageHeader headingLevel={2} title="Hidratação" subtitle="Seu diário de água" icon={<Droplets size={24}/>} accent="var(--c-blue)"/>
    <div className="hs-layout">
      <section className="hs-panel" aria-label="Registro de água">
        <div className="hs-heading">
          <div><span className="hs-label">HIDRATAÇÃO DIÁRIA</span><h3>{date===today?"Hoje":date?shortDate(date):"Carregando…"}</h3></div>
          <div className="hs-date">
            <button aria-label="Dia anterior" disabled={!date} onClick={()=>setDate(shiftHealthDate(date,-1))}><ChevronLeft size={17}/></button>
            <label className="flex items-center gap-1"><CalendarDays size={14} aria-hidden="true"/><input aria-label="Data do registro de água" type="date" value={date} max={today} onChange={e=>e.target.value&&setDate(e.target.value)}/></label>
            <button aria-label="Próximo dia" disabled={!date||date>=today} onClick={()=>setDate(shiftHealthDate(date,1))}><ChevronRight size={17}/></button>
          </div>
        </div>
        <div className="hs-main hs-orbit-instrument">
          <div className="hs-orbit-stage">
            <svg viewBox="0 0 320 320" aria-hidden="true" className="hs-dial">
              <defs><linearGradient id="hsdialblue" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c2e9ff"/><stop offset=".5" stopColor="#479ee6"/><stop offset="1" stopColor="#2264bb"/></linearGradient></defs>
              <circle cx="160" cy="160" r="142" stroke="currentColor" strokeOpacity=".06" fill="none"/>
              <circle cx="160" cy="160" r="124" stroke="currentColor" strokeOpacity=".085" strokeWidth="12" fill="none"/>
              {Array.from({length:64},(_,i)=>{const a=(i*360/64-90)*Math.PI/180, r1=i%8===0?130:136;return <line key={i} x1={(160+Math.cos(a)*r1).toFixed(3)} y1={(160+Math.sin(a)*r1).toFixed(3)} x2={(160+Math.cos(a)*141).toFixed(3)} y2={(160+Math.sin(a)*141).toFixed(3)} stroke="currentColor" strokeOpacity={i%8===0?.38:.16} strokeWidth={i%8===0?1.8:.9}/>})}
              <motion.circle cx="160" cy="160" r="124" fill="none" stroke="url(#hsdialblue)" strokeWidth="12" strokeLinecap="round" transform="rotate(-90 160 160)" strokeDasharray={(2*Math.PI*124).toFixed(3)} initial={false} animate={{strokeDashoffset:2*Math.PI*124*(1-Math.max(0,Math.min(1,day.totalMl/WATER_GOAL_ML)))}} transition={{duration:reduced?0:.65}}/>
              <circle cx="160" cy="160" r="103" stroke="currentColor" strokeOpacity=".1" strokeDasharray="2 6" fill="none"/>
            </svg>
            <div className="hs-orbit-glass"><LiquidGlass ratio={day.totalMl/WATER_GOAL_ML} large/></div>
            <motion.div key={revision} className="hs-ripple" initial={{opacity:.4,scale:.75}} animate={{opacity:0,scale:1.1}} transition={{duration:reduced?0:1}}/>
            <span className="hs-dial-scale scale-top">2 L</span><span className="hs-dial-scale scale-left">1.500</span><span className="hs-dial-scale scale-right">500</span><span className="hs-dial-scale scale-bottom">1 L</span>
          </div>
          <motion.div className="hs-orbit-readout" key={date} initial={{opacity:0,x:-5}} animate={{opacity:1,x:0}} transition={{duration:reduced?0:.3}}>
            <span className="hs-label">VOLUME REGISTRADO</span>
            <p className="hs-volume">{fmt(day.totalMl)}</p>
            <div className="hs-orbit-percent"><span>{pct}%</span><small>da meta pessoal · 2 L</small>{day.totalMl>=WATER_GOAL_ML&&<Check size={16} className="text-success"/>}</div>
            <span className="hs-orbit-meta"><Droplets size={15}/> {day.entries.filter(e=>e.source==="portion").length} {day.entries.filter(e=>e.source==="portion").length===1?"porção registrada":"porções registradas"}</span>
          </motion.div>
        </div>
        <div className="hs-cups" aria-label="Oito copos de 250 ml">
          {Array.from({length:8},(_,i)=><div key={i}><LiquidGlass ratio={(day.totalMl-i*250)/250}/><span>{(i+1)*250}</span></div>)}
        </div>
        <div className="hs-portions">
          {[150,250,500].map(ml=><motion.button whileTap={reduced?undefined:{scale:.96}} key={ml} disabled={!date||date>today} onClick={()=>add(ml)} className="hs-preset"><Plus size={15}/> {ml} ml</motion.button>)}
        </div>
        <form className="hs-custom" onSubmit={e=>{e.preventDefault();add(Number(custom))}}>
          <label><GlassWater size={16} className="shrink-0"/><input type="number" aria-label="Porção personalizada em ml" value={custom} onChange={e=>setCustom(e.target.value)} min={1} max={5000} step={1} placeholder="Outra porção"/><span className="text-xs">ml</span></label>
          <button disabled={!custom||!date||date>today}>Registrar</button>
        </form>
        {error&&<p className="mt-2 text-xs text-danger" role="alert">{error}</p>}
      </section>
      <section className="hs-panel">
        <div className="hs-heading"><div><span className="hs-label">SEU RITMO</span><h3>Histórico</h3></div><div className="hs-period">{periods.map(p=><button key={p.id} onClick={()=>setPeriod(p.id)} aria-pressed={period===p.id}>{p.label}</button>)}</div></div>
        <div className="hs-statstrip">
          {[{title:"Volume",value:fmt(total)},{title:"Média registrada",value:mean===null?"—":fmt(mean)},{title:"Dias com dados",value:String(recorded.length)}].map(k=><div key={k.title}><p>{k.title}</p><b>{k.value}</b></div>)}
        </div>
        <div className="hs-chart">
          <div className="hs-chart-inner" style={{minWidth:chart.length>16?chart.length*21:undefined}}>
            <div className="hs-goal" style={{bottom:`${WATER_GOAL_ML/max*100}%`}}><span>2 L</span></div>
            {chart.map((d,i)=><button type="button" key={d.date} aria-current={d.date===date} aria-label={`${d.label}: ${d.recorded?fmt(d.amount):"sem dados"}`} title={`${d.label} · ${d.recorded?fmt(d.amount):"Sem dados"}`} onClick={()=>setDate(d.date)} className="hs-column">
              <motion.div initial={{height:0}} animate={{height:d.recorded?Math.max(2,d.amount/max*100)+"%":"2px"}} transition={{duration:reduced?0:.45,delay:reduced?0:Math.min(i*.012,.16)}} className={`hs-bar ${d.recorded?d.amount>=WATER_GOAL_ML?"hit":"":"missing"}`}/>
              <span className="hs-value">{d.recorded?fmt(d.amount):"Sem dados"}</span>
              {(chart.length<=16||i%5===0)&&<span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] text-text-muted">{d.label}</span>}
            </button>)}
          </div>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-text-muted"><span className="h-1.5 w-4 rounded" style={{background:"var(--hs-water)"}}/> {chart.length&&history.length>31?"Média nos dias registrados":"Volume por dia"} <span className="ml-2 h-1 w-3 rounded bg-border"/> Sem registro</div>
        {recorded.length===0&&<p className="mt-3 text-xs text-text-muted">Nenhuma ingestão registrada neste período.</p>}
      </section>
    </div>
    <section className="hs-log">
      <h3 className="hs-heading font-semibold">Porções registradas <span className="ml-auto text-xs font-normal text-text-muted">{date?shortDate(date):""}</span></h3>
      <div className="hs-log-list">
        <AnimatePresence initial={false}>{[...day.entries].reverse().map(entry=><motion.div key={entry.id} layout={!reduced} initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} exit={{opacity:0,scale:.95}} className="hs-log-item">
          <Droplets size={18} style={{color:"var(--hs-water)"}} className="shrink-0"/>
          <b>{entry.ml<0?"−":""}{fmt(Math.abs(entry.ml))}</b>
          <small>{entry.time?new Date(entry.time).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):entry.source==="legacy"?"Registro anterior":"Ajuste do contador"}</small>
          {entry.source==="portion"&&(editing===entry.id?<><button className="!w-auto text-xs text-danger underline" onClick={()=>{const next=adjustWaterPortion(readWaterDay(date),entry.id);commit(next);setEditing(null)}}>Remover</button><button aria-label="Cancelar remoção" onClick={()=>setEditing(null)}><X size={15}/></button></>:<button aria-label={"Remover porção de "+entry.ml+" ml"} onClick={()=>setEditing(entry.id)}><X size={15}/></button>)}
        </motion.div>)}</AnimatePresence>
        {day.entries.length===0&&<p className="col-span-full py-3 text-xs text-text-muted">As porções que você registrar aparecem aqui.</p>}
      </div>
    </section>
  </div>;
}
