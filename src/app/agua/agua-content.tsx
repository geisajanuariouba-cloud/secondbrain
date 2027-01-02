"use client";
import {useHealthData} from "@/lib/health-example";
import "./hydration-studio.css";
import "./hydration-optimio.css";
import "./hydration-console.css";
import {playHealthFeedback} from "@/lib/health-feedback";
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
        <motion.path d="M-20 0 Q0 -3 20 0 T60 0 T100 0 V105 H-20Z" fill={"url(#"+id+"water)"} animate={reduced||!large?undefined:{x:[-3,3,-3]}} transition={{duration:4.5,repeat:Infinity,ease:"easeInOut"}}/>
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
function VolumetricVessel({ratio,pouring}:{ratio:number;pouring:boolean}){
  const id=useId().replace(/:/g,""), reduced=useHealthReducedMotion();
  const t=Math.max(0,Math.min(1,ratio)), top=215-t*169;
  const glass="M22 34 Q90 52 158 34 L146 217 Q145 234 90 235 Q35 234 34 217 Z";
  return <svg viewBox="0 0 180 255" aria-hidden="true">
    <defs>
      <clipPath id={id+"clip"}><path d="M25 37 Q90 55 155 37 L143 215 Q90 235 37 215 Z"/></clipPath>
      <linearGradient id={id+"surface"} x1="0" y1="0" x2="1" y2="0"><stop stopColor="#c8eefb" stopOpacity=".65"/><stop offset=".17" stopColor="#fbffff" stopOpacity=".86"/><stop offset=".23" stopColor="#e2fafd" stopOpacity=".17"/><stop offset=".45" stopColor="#ecfcff" stopOpacity=".14"/><stop offset=".76" stopColor="#d0f0fb" stopOpacity=".19"/><stop offset=".89" stopColor="#fbffff" stopOpacity=".72"/><stop offset="1" stopColor="#86c1e8" stopOpacity=".52"/></linearGradient>
      <linearGradient id={id+"liquid"} x1="0" y1="0" x2=".95" y2=".7"><stop stopColor="#d8f7ff" stopOpacity=".9"/><stop offset=".25" stopColor="#9ee9ff" stopOpacity=".88"/><stop offset=".68" stopColor="#36adee" stopOpacity=".89"/><stop offset="1" stopColor="#1275c9" stopOpacity=".8"/></linearGradient>
      <radialGradient id={id+"top"} cx=".35" cy=".2"><stop stopColor="#f5ffff" stopOpacity=".96"/><stop offset=".63" stopColor="#bdeeff" stopOpacity=".84"/><stop offset="1" stopColor="#4499db" stopOpacity=".63"/></radialGradient>
      <linearGradient id={id+"rim"} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#f8ffff" stopOpacity=".88"/><stop offset=".52" stopColor="#81badb" stopOpacity=".55"/><stop offset="1" stopColor="#e0f7ff" stopOpacity=".85"/></linearGradient>
    </defs>
    <ellipse cx="90" cy="239" rx="59" ry="8" fill="#163a67" opacity=".16"/>
    <path d={glass} fill={"url(#"+id+"surface)"} stroke={"url(#"+id+"rim)"} strokeWidth="2.4"/>
    <g clipPath={"url(#"+id+"clip)"}>
      <motion.g initial={false} animate={{y:top}} transition={reduced?{duration:0}:{type:"spring",stiffness:57,damping:17}}>
        <motion.path d="M18 0 Q48 -7 87 0 T162 0 L162 250 H18 Z" fill={"url(#"+id+"liquid)"} animate={reduced?undefined:{d:["M18 0 Q48 -7 87 0 T162 0 L162 250 H18 Z","M18 0 Q48 7 87 0 T162 0 L162 250 H18 Z","M18 0 Q48 -7 87 0 T162 0 L162 250 H18 Z"]}} transition={{duration:3.7,repeat:Infinity,ease:"easeInOut"}} opacity={t>0?1:0}/>
        <ellipse cx="90" cy="0" rx="66" ry="10" fill={"url(#"+id+"top)"} opacity={t>0?.95:0} stroke="#dffaff" strokeOpacity=".7" strokeWidth="1"/>
        {t>0&&[0,1,2].map((i)=><motion.circle key={i} cx={45+i*36} cy={22+(i%3)*29} r={i%3+1.15} fill="none" stroke="#f6ffff" strokeWidth="1.1" opacity=".48" animate={reduced||!pouring?undefined:{cy:[29+(i%3)*28,9+(i%3)*12],opacity:[0,.6,0]}} transition={{duration:3.1+i*.2,delay:i*.31,repeat:0}}/>)}
        {pouring&&!reduced&&<motion.ellipse cx="90" cy="0" rx="22" ry="3.5" initial={{opacity:.8,scale:.5}} animate={{opacity:0,scale:2.6}} transition={{duration:1.05}} fill="none" stroke="#e5fbff" strokeWidth="1.7"/>}
      </motion.g>
      <path d="M31 43 Q38 52 42 208 Q43 220 50 222 L39 45 Z" fill="#f4fdff" opacity=".65"/>
      <path d="M148 44 Q142 52 136 213 Q133 223 128 224 L141 43 Z" fill="#f4fdff" opacity=".4"/>
      <path d="M52 87 Q59 117 54 176 L50 200 Q53 152 48 101 Z" fill="#fff" opacity=".19"/>
      {Array.from({length:7},(_,i)=><path key={i} d={`M128 ${66+i*22} h${i%2===0?10:6}`} stroke="#4c87ab" opacity=".48" strokeWidth="1.2"/>)}
    </g>
    <ellipse cx="90" cy="34" rx="68" ry="12" fill="#ddfaff" fillOpacity=".2" stroke={"url(#"+id+"rim)"} strokeWidth="2.5"/>
    <ellipse cx="90" cy="34" rx="60" ry="9" fill="none" stroke="#f6ffff" strokeOpacity=".85" strokeWidth=".9"/>
    <path d="M37 214 Q90 234 143 214 M39 220 Q90 240 141 220" fill="none" stroke={"url(#"+id+"rim)"} strokeWidth="2.1"/>
    {pouring&&!reduced&&<motion.g initial={{opacity:0}} animate={{opacity:[0,1,1,0]}} transition={{duration:1.25,times:[0,.15,.78,1]}}>
      <motion.path d={`M112 -7 Q91 3 86 27 Q83 47 90 ${Math.max(50,top-1)}`} fill="none" stroke="#e2faff" strokeWidth="9" strokeLinecap="round" opacity=".92" initial={{pathLength:0}} animate={{pathLength:1}} transition={{duration:.3}}/>
      <motion.path d={`M112 -7 Q91 3 86 27 Q83 47 90 ${Math.max(50,top-1)}`} fill="none" stroke="#52c5f4" strokeWidth="4" strokeLinecap="round" opacity=".72" initial={{pathLength:0}} animate={{pathLength:1}} transition={{duration:.3}}/>
      {[0,1,2].map(i=><motion.circle key={i} cx={90+i*7} cy="32" r={2+i*.7} fill="#f3ffff" animate={{cy:[11,top],opacity:[0,.85,0]}} transition={{duration:.55,delay:.18*i}}/>)}
    </motion.g>}
  </svg>
}
export default function AguaContent() {
 const {storage,example}=useHealthData();
  const [date,setDate]=useState("");
  const [view,setView]=useState<"registro"|"tendencias">("registro");
  const [trendEnd,setTrendEnd]=useState("");
  const [period,setPeriod]=useState<HealthPeriod>("week");
  const [revision,setRevision]=useState(0);
  const [custom,setCustom]=useState("");
  const [editing,setEditing]=useState<string|null>(null);
  const [error,setError]=useState("");
  const [pour,setPour]=useState<{id:string;ml:number;date:string}|null>(null);
  const reduced=useHealthReducedMotion();
  useEffect(()=>{
    setDate(todayLocalISO());setTrendEnd(todayLocalISO());
    const refresh=()=>setRevision(v=>v+1);
    window.addEventListener("storage",refresh);window.addEventListener("health-data-change",refresh);window.addEventListener("health-example-change",refresh);window.addEventListener("focus",refresh);
    return()=>{window.removeEventListener("storage",refresh);window.removeEventListener("health-data-change",refresh);window.removeEventListener("health-example-change",refresh);window.removeEventListener("focus",refresh)};
  },[]);
  const today=todayLocalISO();
  const day=useMemo(()=>date?readWaterDay(date,storage):emptyDay(""),[date,revision]);
  const history=useMemo(()=>{
    if(!date)return [];
    const keys=storedHealthDates(["agua-","health-water-"],storage);
    return healthDates(period,trendEnd||date,keys[0]).map(d=>readWaterDay(d,storage));
  },[date,trendEnd,period,revision,storage]);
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
    if(!next.date||!writeWaterDay(next,storage,!example)){setError("Não foi possível salvar. Tente novamente.");return false}
    setRevision(i=>i+1);setError("");return true;
  }
  function add(ml:number){
    if(!date||!Number.isInteger(ml)||ml<=0||ml>5000){setError("Informe uma porção válida em ml.");return}
    if(commit(addWaterPortion(readWaterDay(date,storage),ml))){setCustom("");setEditing(null);playHealthFeedback("water");setPour({id:String(Date.now())+"-"+ml,ml,date})}
  }
  const pouring=!!pour&&pour.date===date;
  const distribution=[{name:"Manhã",start:0,end:12,ml:0},{name:"Tarde",start:12,end:18,ml:0},{name:"Noite",start:18,end:24,ml:0}];
  for(const d of history)for(const entry of d.entries){if(entry.source!=="portion"||entry.ml<=0||!entry.time)continue;const timestamp=new Date(entry.time);if(!Number.isFinite(timestamp.valueOf()))continue;const hour=timestamp.getHours();const bucket=distribution.find(g=>hour>=g.start&&hour<g.end);if(bucket)bucket.ml+=entry.ml}
  const knownTime=distribution.reduce((a,g)=>a+g.ml,0);
  const selectDate=(d:string)=>{if(d&&d<=today){playHealthFeedback("select");setDate(d);setPour(null)}};
  return <div className="hydration-studio space-y-4">
    <PageHeader headingLevel={2} title="Hidratação" subtitle="Registre porções e acompanhe seu histórico" icon={<Droplets size={24}/>} accent="var(--c-blue)"/>
    <div className="hc-toolbar">
      <div className="hc-segment" role="group" aria-label="Visualização da hidratação"><button aria-pressed={view==="registro"} onClick={()=>{setView("registro");playHealthFeedback("select")}}><GlassWater size={15}/> Registro</button><button aria-pressed={view==="tendencias"} onClick={()=>{setView("tendencias");playHealthFeedback("select")}}><History size={15}/> Tendências</button></div>
      {view==="registro"?<div className="hc-date"><button aria-label="Dia anterior" disabled={!date} onClick={()=>selectDate(shiftHealthDate(date,-1))}><ChevronLeft size={16}/></button><label><CalendarDays size={14}/><input aria-label="Data do registro de água" type="date" value={date} max={today} onChange={e=>selectDate(e.target.value)}/></label><button aria-label="Próximo dia" disabled={!date||date>=today} onClick={()=>selectDate(shiftHealthDate(date,1))}><ChevronRight size={16}/></button></div>:<div className="hc-date"><label>Até <input type="date" aria-label="Data final das tendências de água" value={trendEnd||today} max={today} onChange={e=>{if(e.target.value&&e.target.value<=today){setTrendEnd(e.target.value);playHealthFeedback("select")}}}/></label></div>}
    </div>
    <AnimatePresence mode="wait" initial={false}>{view==="registro"?<motion.div key="registro" className="hc-daily" initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:reduced?0:.18}}>
      <section className="hc-console" aria-label="Registro de água">
        <div className="hc-main-graphic">
          <div className="h6-vessel-stage"><VolumetricVessel ratio={day.totalMl/WATER_GOAL_ML} pouring={pouring}/><AnimatePresence>{pouring&&pour&&<motion.div key={pour.id} className="h6-pour-number" initial={{opacity:0,y:9,scale:.85}} animate={{opacity:reduced?[0,1,0]:[0,1,1,0],y:reduced?0:[9,0,-4,-16],scale:reduced?1:[.85,1,1,.98]}} transition={{duration:reduced?0.5:1.25,times:reduced?[0,.3,1]:[0,.2,.75,1]}} onAnimationComplete={()=>setPour(current=>current?.id===pour.id?null:current)}>+{fmt(pour.ml)}</motion.div>}</AnimatePresence></div>
          <motion.div key={date} initial={{opacity:0,x:-5}} animate={{opacity:1,x:0}} className="hc-current"><small>Volume registrado {date===today?"hoje":date?shortDate(date):""}</small><motion.strong key={day.totalMl} initial={{opacity:.6,scale:.97,y:4}} animate={{opacity:1,scale:1,y:0}}>{fmt(day.totalMl)}</motion.strong><div className="hc-progress-orbit"><div className="hc-progress-ring"><svg viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="20" fill="none" stroke="currentColor" strokeWidth="5" opacity=".13"/><motion.circle cx="25" cy="25" r="20" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 25 25)" initial={false} animate={{pathLength:Math.max(0,Math.min(1,pct/100))}} transition={{duration:reduced?0:.55}}/></svg><b>{pct}%</b></div><span>Meta pessoal<br/>2 L</span></div></motion.div>
        </div>
        <div className="hc-dose-console">
          <h3>Adicionar porção</h3>
          <div className="hc-doses">{[150,250,500].map((ml,i)=><motion.button whileTap={reduced?undefined:{scale:.92}} key={ml} disabled={!date||date>today} onClick={()=>add(ml)} className="hc-dose" aria-label={ml+" ml"}><LiquidGlass ratio={i===0?.42:i===1?.72:1}/><span>+ {ml} ml</span></motion.button>)}</div>
          <form className="hc-custom" onSubmit={e=>{e.preventDefault();add(Number(custom))}}><label><input type="number" aria-label="Porção personalizada em ml" value={custom} onChange={e=>setCustom(e.target.value)} min={1} max={5000} step={1} placeholder="Outra porção"/><span>ml</span></label><button disabled={!custom||!date||date>today}>Registrar</button></form>
          <p className="hc-dose-tip"><Droplets size={15}/> As quantidades são somadas ao registro do dia selecionado.</p>
          {error&&<p className="text-xs text-danger" role="alert">{error}</p>}
        </div>
        <div className="hc-cuprail" aria-label="Oito copos de 250 ml">{Array.from({length:8},(_,i)=><div key={i}><LiquidGlass ratio={(day.totalMl-i*250)/250}/><span>{(i+1)*250}</span></div>)}</div>
      </section>
      <section className="hc-log" aria-label="Porções registradas">
        <div className="hc-log-head"><h3>Porções do dia</h3><small>{date?shortDate(date):""}</small></div>
        {day.entries.length===0?<div className="hc-log-empty"><GlassWater size={30}/><p>Nenhuma porção registrada.</p></div>:<div className="hc-log-line"><AnimatePresence initial={false}>{[...day.entries].reverse().map(entry=><motion.div key={entry.id} layout={!reduced} initial={{opacity:0,y:6,scale:.96}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,x:8,scale:.96}} className="hc-log-entry"><span className="hc-log-drop"><Droplets size={16}/></span><div><strong>{entry.ml<0?"−":""}{fmt(Math.abs(entry.ml))}</strong><small>{entry.time?new Date(entry.time).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):entry.source==="legacy"?"Registro anterior":"Ajuste"}</small></div>{entry.source==="portion"&&(editing===entry.id?<button className="!w-auto text-danger underline" onClick={()=>{const next=adjustWaterPortion(readWaterDay(date,storage),entry.id);if(commit(next))playHealthFeedback("tap");setEditing(null)}}>Remover</button>:<button aria-label={"Remover porção de "+entry.ml+" ml"} onClick={()=>{playHealthFeedback("tap");setEditing(entry.id)}}><X size={15}/></button>)}</motion.div>)}</AnimatePresence></div>}
        {editing&&<button className="hc-trend-action" onClick={()=>{setEditing(null);playHealthFeedback("close")}}>Cancelar remoção <X size={14}/></button>}
        <div className="hc-log-footer"><History size={14}/> {day.entries.filter(e=>e.source==="portion").length} {day.entries.filter(e=>e.source==="portion").length===1?"porção individual":"porções individuais"}</div>
      </section>
    </motion.div>:<motion.div key="tendencias" className="hc-trends-grid" initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:reduced?0:.18}}>
      <section className="hc-trend">
        <div className="hc-trend-head"><h3>Volume por período</h3><div className="hs-period">{periods.map(p=><button key={p.id} onClick={()=>{playHealthFeedback("select");setPeriod(p.id)}} aria-pressed={period===p.id}>{p.label}</button>)}</div></div>
        <div className="hc-metric-ribbon">{[{title:"Volume total",value:fmt(total)},{title:"Média registrada",value:mean===null?"—":fmt(mean)},{title:"Dias com dados",value:String(recorded.length)}].map(k=><div key={k.title}><small>{k.title}</small><b>{k.value}</b></div>)}</div>
        <div className="hc-chart"><div className="h6-chart-inner" style={{minWidth:chart.length>14?chart.length*25:undefined}}>
          {chart.map((d,i)=><button key={d.date} type="button" aria-current={d.date===date} aria-label={`${d.label}: ${d.recorded?fmt(d.amount):"sem dados"}`} title={`${d.label} · ${d.recorded?fmt(d.amount):"Sem dados"}`} className="h6-column" onClick={()=>selectDate(d.date)}><div className="h6-stack">{Array.from({length:10},(_,j)=>{const part=Math.max(0,Math.min(1,d.amount/max*10-j));return <i key={j} className={d.recorded?"":"unknown"}>{d.recorded&&<motion.span initial={{height:0}} animate={{height:part*100+"%"}} transition={{duration:reduced?0:.35,delay:reduced?0:Math.min((i+j)*.012,.18)}}/>}</i>})}</div><span className="hs-value">{d.recorded?fmt(d.amount):"Sem dados"}</span><small>{chart.length<=16||i%5===0?d.label:""}</small></button>)}
        </div></div>
        <p className="text-[11px] text-text-muted">{recorded.length===0?"Sem registro neste período.":history.length>31?"Média nos dias registrados":"Volume por dia"} · Escala até {fmt(max)}</p>
        <button className="hc-trend-action" onClick={()=>{setView("registro");playHealthFeedback("open")}}>Abrir registro de {date?shortDate(date):"hoje"} <ChevronRight size={15}/></button>
      </section>
      <section className="hc-trend"><div className="hc-trend-head"><h3>Horários de registro</h3><ClockIcon/></div><p className="text-xs text-text-muted">Volume de porções com horário informado, no período selecionado.</p><div className="hc-distribution">{distribution.map(g=><div key={g.name} className="hc-time-row"><span>{g.name}</span><div className="hc-time-track"><motion.div initial={{width:0}} animate={{width:(knownTime?g.ml/knownTime*100:0)+"%"}} transition={{duration:reduced?0:.45}}/></div><b>{knownTime?fmt(g.ml):"—"}</b></div>)}</div><p className="text-[11px] text-text-muted">Registros antigos sem hora não entram nesta distribuição.</p></section>
    </motion.div>}</AnimatePresence>
  </div>;
}
function ClockIcon(){return <History size={17} style={{color:"var(--hc-blue)"}}/>}
