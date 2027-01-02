"use client";
import {useHealthData} from "@/lib/health-example";
import "./hydration-studio.css";
import "./hydration-optimio.css";
import "./hydration-console.css";
import "./hydration-carafe.css";
import "./hydration-reference.css";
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
// A photograph of an empty vessel with independently animated liquid. Shape and level
// are calibrated to the photographed glass interior; displayed millilitres are ledger values.
const carafeWidths=[{y:1288,w:480},{y:1140,w:500},{y:995,w:500},{y:850,w:489},{y:700,w:442},{y:580,w:366},{y:480,w:303}];
function carafeLevel(ratio:number){const t=Math.max(0,Math.min(1,ratio));const areas=carafeWidths.slice(1).map((v,i)=>(carafeWidths[i].w**2+v.w**2)/2*(carafeWidths[i].y-v.y));let left=areas.reduce((a,b)=>a+b,0)*t;for(let i=0;i<areas.length;i++){const a=carafeWidths[i],b=carafeWidths[i+1];if(left<=areas[i]){const f=left/areas[i];return {y:a.y+(b.y-a.y)*f,w:a.w+(b.w-a.w)*f}}left-=areas[i]}return {y:480,w:303}}
function VolumetricVessel({ratio,pouring}:{ratio:number;pouring:boolean}){
  const id=useId().replace(/:/g,""),reduced=useHealthReducedMotion();const t=Math.max(0,Math.min(1,ratio)),level=carafeLevel(t);
  const inside="M348 170 Q512 190 687 168 C673 255 646 326 668 430 C685 513 738 606 756 748 C774 885 777 1086 767 1217 Q765 1322 704 1331 Q518 1372 327 1328 Q257 1311 258 1218 C255 1088 261 883 279 748 C297 605 347 506 365 431 C388 330 363 253 348 170Z";
  return <div className="water-photo-vessel" aria-hidden="true"><img src="/health/water-r9-carafe.webp" alt="" draggable={false}/><svg viewBox="0 0 1024 1536" preserveAspectRatio="xMidYMid slice" className="water-photo-overlay"><defs><clipPath id={id+"clip"}><path d={inside}/></clipPath><linearGradient id={id+"water"} x1="0" y1="0" x2="1" y2=".2"><stop stopColor="#76c2e4" stopOpacity=".62"/><stop offset=".20" stopColor="#b4e7f5" stopOpacity=".22"/><stop offset=".55" stopColor="#8ecfe8" stopOpacity=".30"/><stop offset=".88" stopColor="#4e9fca" stopOpacity=".69"/><stop offset="1" stopColor="#2b83ba" stopOpacity=".54"/></linearGradient><linearGradient id={id+"depth"} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#a5e1f7" stopOpacity=".12"/><stop offset="1" stopColor="#2798df" stopOpacity=".32"/></linearGradient></defs><g clipPath={`url(#${id}clip)`} opacity={t>0?1:0}><motion.g initial={false} animate={{y:level.y}} transition={reduced?{duration:0}:{type:"spring",stiffness:49,damping:16}}><path d="M230 -1 Q510 9 800 -1 L800 1050H230Z" fill={`url(#${id}water)`}/><path d="M230 0Q510 8 800 0V1000H230Z" fill={`url(#${id}depth)`}/><motion.ellipse cx="515" cy="0" initial={false} animate={{rx:level.w/2,ry:Math.max(7,level.w*.028)}} transition={reduced?{duration:0}:{type:"spring",stiffness:49,damping:16}} fill="#bfeeff" fillOpacity=".45" stroke="#358bb7" strokeOpacity=".86" strokeWidth="3.5"/>{pouring&&!reduced&&<motion.ellipse cx="515" cy="0" rx="86" ry="10" initial={{opacity:.85,scale:.6}} animate={{opacity:0,scale:2.4}} transition={{duration:1.1}} fill="none" stroke="#f6ffff" strokeWidth="4"/>}</motion.g></g>{Array.from({length:8},(_,i)=>{const ml=2000-i*250,y=carafeLevel(ml/2000).y;return <g key={ml}><path d={`M475 ${y}h50`} stroke="#275b78" strokeWidth="2.3"/><text x="547" y={y+11} fontSize="34" fill="#17394e" fontWeight={Math.abs(t-ml/2000)<.015?700:400}>{(ml/1000).toFixed(2).replace(".",",")} L</text></g>})}</svg></div>
}
function WeeklyGlass({ratio}:{ratio:number}){const id=useId().replace(/:/g,""),reduced=useHealthReducedMotion();const t=Math.max(0,Math.min(1,ratio));return <span className="water-week-photo" aria-hidden="true"><img src="/health/water-r9-glass-empty.webp" alt=""/><svg viewBox="0 0 100 100"><defs><clipPath id={id+"glass"}><path d="M14 16Q50 21 86 16 L77 69Q75 79 50 80 Q25 79 23 69 Z"/></clipPath><linearGradient id={id+"fill"} x1="0" y1="0" x2="1" y2="0"><stop stopColor="#5db8e6" stopOpacity=".75"/><stop offset=".5" stopColor="#b8e5f8" stopOpacity=".35"/><stop offset="1" stopColor="#378dc2" stopOpacity=".75"/></linearGradient></defs><g clipPath={`url(#${id}glass)`} opacity={t>0?1:0}><motion.g initial={false} animate={{y:77-59*t}} transition={reduced?{duration:0}:{duration:.35}}><path d="M13 0Q50 4 87 0V100H13Z" fill={`url(#${id}fill)`}/><ellipse cx="50" cy="0" rx={29+6*t} ry="2.4" fill="#c9f0ff" stroke="#438cba" strokeWidth=".7"/></motion.g></g></svg></span>}
export default function AguaContent() {
 const {storage,example}=useHealthData();
  const [date,setDate]=useState("");
  const [view,setView]=useState<"registro"|"tendencias">("registro");
  const [trendEnd,setTrendEnd]=useState("");
  const [period,setPeriod]=useState<HealthPeriod>("week");
  const [revision,setRevision]=useState(0);
  const [custom,setCustom]=useState("");
  const [dose,setDose]=useState<number|"custom">(250);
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
  const week=useMemo(()=>healthDates("week",today).map(d=>date?readWaterDay(d,storage):emptyDay(d)),[today,date,revision,storage]);
  const distribution=[{name:"Manhã",start:0,end:12,ml:0},{name:"Tarde",start:12,end:18,ml:0},{name:"Noite",start:18,end:24,ml:0}];
  for(const d of history)for(const entry of d.entries){if(entry.source!=="portion"||entry.ml<=0||!entry.time)continue;const timestamp=new Date(entry.time);if(!Number.isFinite(timestamp.valueOf()))continue;const hour=timestamp.getHours();const bucket=distribution.find(g=>hour>=g.start&&hour<g.end);if(bucket)bucket.ml+=entry.ml}
  const knownTime=distribution.reduce((a,g)=>a+g.ml,0);
  const selectDate=(d:string)=>{if(d&&d<=today){playHealthFeedback("select");setDate(d);setPour(null)}};
  return <div className="hydration-studio space-y-4">
    <div className="hc-toolbar">
      <div className="hc-segment" role="group" aria-label="Visualização da hidratação"><button aria-pressed={view==="registro"} onClick={()=>{setView("registro");playHealthFeedback("select")}}><GlassWater size={15}/> Registro</button><button aria-pressed={view==="tendencias"} onClick={()=>{setView("tendencias");playHealthFeedback("select")}}><History size={15}/> Tendências</button></div>
      {view==="registro"?<div className="hc-date"><button aria-label="Dia anterior" disabled={!date} onClick={()=>selectDate(shiftHealthDate(date,-1))}><ChevronLeft size={16}/></button><label><CalendarDays size={14}/><input aria-label="Data do registro de água" type="date" value={date} max={today} onChange={e=>selectDate(e.target.value)}/></label><button aria-label="Próximo dia" disabled={!date||date>=today} onClick={()=>selectDate(shiftHealthDate(date,1))}><ChevronRight size={16}/></button></div>:<div className="hc-date"><label>Até <input type="date" aria-label="Data final das tendências de água" value={trendEnd||today} max={today} onChange={e=>{if(e.target.value&&e.target.value<=today){setTrendEnd(e.target.value);playHealthFeedback("select")}}}/></label></div>}
    </div>
    <AnimatePresence mode="wait" initial={false}>{view==="registro"?<motion.div key="registro" className="hc-daily" initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:reduced?0:.18}}>
      <section className="hc-console carafe-console" aria-label="Registro de água"><div className="carafe-scene"><VolumetricVessel ratio={day.totalMl/WATER_GOAL_ML} pouring={pouring}/><AnimatePresence>{pouring&&pour&&<motion.div key={pour.id} className="carafe-pour-label" initial={{opacity:0,y:10}} animate={{opacity:[0,1,1,0],y:[10,0,-8,-18]}} transition={{duration:reduced?.6:1.3}} onAnimationComplete={()=>setPour(current=>current?.id===pour.id?null:current)}>+{fmt(pour.ml)}</motion.div>}</AnimatePresence></div><div className="carafe-controls"><motion.div className="carafe-amount" key={day.totalMl} initial={{opacity:.7,y:3}} animate={{opacity:1,y:0}}><strong>{fmt(day.totalMl)}</strong><span> / 2 L</span></motion.div><div className="carafe-stats"><div><small>Água registrada</small><b>{fmt(day.totalMl)}</b></div><div><small>Meta pessoal</small><b>2 L</b></div></div><h3>Selecionar porção</h3><div className="carafe-doses">{[150,250,350,500].map((ml,i)=><motion.button key={ml} aria-pressed={dose===ml} aria-label={ml+" ml"} onClick={()=>{setDose(ml);playHealthFeedback("select")}} whileTap={reduced?undefined:{scale:.92}}><img className="water-dose-photo" src={`/health/water-r9-glass-${ml}.webp`} alt="" draggable={false}/><span>{ml} ml</span>{dose===ml&&<i><Check size={12}/></i>}</motion.button>)}<button aria-pressed={dose==="custom"} onClick={()=>{setDose("custom");playHealthFeedback("select")}}><span className="carafe-custom-icon"><Plus size={24}/></span><span>Personalizar</span></button></div><form className="carafe-form" onSubmit={e=>{e.preventDefault();add(dose==="custom"?Number(custom):dose)}}>{dose==="custom"&&<label>Porção <input type="number" aria-label="Porção personalizada em ml" value={custom} min={1} max={5000} onChange={e=>setCustom(e.target.value)} placeholder="ml" required/></label>}<button type="submit" disabled={!date||date>today||(dose==="custom"&&!custom)}><Plus size={20}/> Registrar água</button></form>{error&&<p role="alert" className="text-xs text-danger">{error}</p>}<div className="carafe-day-line"><h3>{date===today?"Hoje":shortDate(date)}</h3>{day.entries.length?<div className="carafe-timeline">{day.entries.map((e)=><div key={e.id}><i/><b>{e.time?new Date(e.time).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"—"}</b><span>{e.ml<0?"−":""}{fmt(Math.abs(e.ml))}</span></div>)}</div>:<p>Nenhuma porção registrada neste dia.</p>}</div></div></section><aside className="carafe-week"><h3>Últimos 7 dias</h3>{week.map(d=><button key={d.date} onClick={()=>selectDate(d.date)} aria-current={date===d.date}><span><b>{new Date(d.date+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short"})}</b><small>{d.recorded?fmt(d.totalMl):"Sem registro"}</small></span><WeeklyGlass ratio={d.totalMl/WATER_GOAL_ML}/></button>)}<button className="carafe-trend-link" onClick={()=>{setView("tendencias");playHealthFeedback("open")}}><History size={16}/> Ver tendências <ChevronRight size={16}/></button></aside>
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
