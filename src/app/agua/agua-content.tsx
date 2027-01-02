"use client";
import {useHealthData} from "@/lib/health-example";
import "./hydration-studio.css";
import "./hydration-optimio.css";
import "./hydration-console.css";
import "./hydration-carafe.css";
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
  const t=Math.max(0,Math.min(1,ratio)), top=334-t*242;
  const glass="M68 45 C69 83 91 108 77 153 C62 202 37 259 41 312 Q40 341 67 348 Q125 360 183 348 Q210 341 209 312 C213 259 188 202 173 153 C159 108 181 83 182 45 Z";
  return <svg viewBox="0 0 270 380" aria-hidden="true" className="carafe-svg"><defs><clipPath id={id+"clip"}><path d={glass}/></clipPath><linearGradient id={id+"glass"}><stop stopColor="#37566a" stopOpacity=".30"/><stop offset=".09" stopColor="#f8ffff" stopOpacity=".9"/><stop offset=".2" stopColor="#bde4eb" stopOpacity=".13"/><stop offset=".72" stopColor="#fff" stopOpacity=".15"/><stop offset=".91" stopColor="#f9ffff" stopOpacity=".86"/><stop offset="1" stopColor="#35566a" stopOpacity=".35"/></linearGradient><linearGradient id={id+"water"} x1="0" y1="0" x2=".95" y2=".72"><stop stopColor="#a9dce8" stopOpacity=".65"/><stop offset=".25" stopColor="#dff8ff" stopOpacity=".56"/><stop offset=".65" stopColor="#54a0c4" stopOpacity=".76"/><stop offset="1" stopColor="#27769d" stopOpacity=".8"/></linearGradient><linearGradient id={id+"wood"} x1="0" y1="0" x2=".12" y2="1"><stop stopColor="#f1cf98"/><stop offset=".34" stopColor="#c89861"/><stop offset=".7" stopColor="#9f7449"/><stop offset="1" stopColor="#d4a56c"/></linearGradient><radialGradient id={id+"rim"}><stop stopColor="#e4f7fc" stopOpacity=".1"/><stop offset=".8" stopColor="#d9f4ff" stopOpacity=".7"/><stop offset="1" stopColor="#4e768e" stopOpacity=".55"/></radialGradient><filter id={id+"blur"}><feGaussianBlur stdDeviation="3"/></filter></defs>
  <ellipse cx="133" cy="358" rx="100" ry="11" fill="#4f6778" opacity=".22" filter={`url(#${id}blur)`}/><path d={glass} fill={`url(#${id}glass)`} stroke="#8babb4" strokeWidth="1.4"/>
  <g clipPath={`url(#${id}clip)`}><motion.g initial={false} animate={{y:top}} transition={reduced?{duration:0}:{type:"spring",stiffness:52,damping:15}} opacity={t>0?1:0}><path d="M30 0 Q125 -8 222 0 V380H30 Z" fill={`url(#${id}water)`}/><ellipse cx="125" cy="0" rx="94" ry="5.5" fill="#b9e4f0" stroke="#6ab1d0" strokeWidth="1.3" opacity=".82"/>{pouring&&!reduced&&<motion.ellipse cx="125" cy="0" rx="26" ry="2.6" initial={{opacity:.85,scale:.6}} animate={{opacity:0,scale:2.5}} transition={{duration:1.1}} fill="none" stroke="#f5ffff" strokeWidth="1.6"/>}</motion.g>
  <path d="M77 61 Q82 91 94 115 Q103 137 80 194 Q48 286 56 322 Q61 339 70 341 Q52 314 68 257 Q104 153 102 126 Q95 89 86 61Z" fill="#fff" opacity=".53"/><path d="M175 58 Q172 94 159 120 Q155 144 180 211 Q208 287 196 327 Q191 341 177 342 Q204 306 181 238 Q147 152 148 126 Q153 88 164 58 Z" fill="#f5ffff" opacity=".48"/>
  {Array.from({length:112},(_,i)=>{const x=48+(i*47%158),y=64+(i*37%275),r=.4+(i%4)*.28;return <g key={i}><circle cx={x} cy={y} r={r} fill="#fff" opacity=".67"/><circle cx={x+.3} cy={y+.6} r={r*.62} fill="none" stroke="#719bab" strokeWidth=".25" opacity=".55"/></g>})}
  </g><path d="M48 316 Q65 348 125 348 Q185 348 202 316 M48 329 Q125 367 202 329" fill="none" stroke={`url(#${id}rim)`} strokeWidth="4" opacity=".82"/>
  <ellipse cx="125" cy="49" rx="58" ry="9" fill="none" stroke="#86a1a7" strokeWidth="2"/><path d="M62 34 Q125 27 188 34 V49 Q125 60 62 49Z" fill={`url(#${id}wood)`} stroke="#936d40" strokeWidth=".6"/><ellipse cx="125" cy="34" rx="64" ry="9" fill="#e7bc83" stroke="#b18a5c" strokeWidth=".8"/>{[0,1,2].map(i=><ellipse key={i} cx="125" cy="34" rx={52-i*11} ry={6-i*1.6} stroke="#bb8e5d" fill="none" opacity=".66" strokeWidth=".5"/>)}
  {Array.from({length:8},(_,i)=>{const amount=2000-i*250,y=334-amount/2000*242;return <g key={i}><path d={`M112 ${y}h13`} stroke="#376e8d" opacity=".85" strokeWidth="1"/><text x="132" y={y+3.8} fontSize="9.5" fill="currentColor" fontWeight={Math.abs(t-amount/2000)<.015?700:400}>{(amount/1000).toFixed(2).replace(".",",")} L</text></g>})}
  {pouring&&!reduced&&<motion.path d={`M142 3 Q124 15 125 52 V${Math.max(61,top-2)}`} stroke="#7bc7ed" strokeWidth="5" strokeLinecap="round" fill="none" initial={{opacity:0,pathLength:0}} animate={{opacity:[0,.9,.9,0],pathLength:[0,1,1,1]}} transition={{duration:1.1}}/>}</svg>
}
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
      <section className="hc-console carafe-console" aria-label="Registro de água"><div className="carafe-scene"><div className="carafe-leaves" aria-hidden="true"><i/><i/><i/><i/></div><VolumetricVessel ratio={day.totalMl/WATER_GOAL_ML} pouring={pouring}/><AnimatePresence>{pouring&&pour&&<motion.div key={pour.id} className="carafe-pour-label" initial={{opacity:0,y:10}} animate={{opacity:[0,1,1,0],y:[10,0,-8,-18]}} transition={{duration:reduced?.6:1.3}} onAnimationComplete={()=>setPour(current=>current?.id===pour.id?null:current)}>+{fmt(pour.ml)}</motion.div>}</AnimatePresence></div><div className="carafe-controls"><motion.div className="carafe-amount" key={day.totalMl} initial={{opacity:.7,y:3}} animate={{opacity:1,y:0}}><strong>{fmt(day.totalMl)}</strong><span> / 2 L</span></motion.div><div className="carafe-stats"><div><small>Água registrada</small><b>{fmt(day.totalMl)}</b></div><div><small>Meta pessoal</small><b>2 L</b></div></div><h3>Selecionar porção</h3><div className="carafe-doses">{[150,250,350,500].map((ml,i)=><motion.button key={ml} aria-pressed={dose===ml} aria-label={ml+" ml"} onClick={()=>{setDose(ml);playHealthFeedback("select")}} whileTap={reduced?undefined:{scale:.92}}><LiquidGlass ratio={.6} large/><span>{ml} ml</span>{dose===ml&&<i><Check size={12}/></i>}</motion.button>)}<button aria-pressed={dose==="custom"} onClick={()=>{setDose("custom");playHealthFeedback("select")}}><span className="carafe-custom-icon"><Plus size={24}/></span><span>Personalizar</span></button></div><form className="carafe-form" onSubmit={e=>{e.preventDefault();add(dose==="custom"?Number(custom):dose)}}>{dose==="custom"&&<label>Porção <input type="number" aria-label="Porção personalizada em ml" value={custom} min={1} max={5000} onChange={e=>setCustom(e.target.value)} placeholder="ml" required/></label>}<button type="submit" disabled={!date||date>today||(dose==="custom"&&!custom)}><Plus size={20}/> Registrar água</button></form>{error&&<p role="alert" className="text-xs text-danger">{error}</p>}<div className="carafe-day-line"><h3>{date===today?"Hoje":shortDate(date)}</h3>{day.entries.length?<div className="carafe-timeline">{day.entries.map((e)=><div key={e.id}><i/><b>{e.time?new Date(e.time).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"—"}</b><span>{e.ml<0?"−":""}{fmt(Math.abs(e.ml))}</span></div>)}</div>:<p>Nenhuma porção registrada neste dia.</p>}</div></div></section><aside className="carafe-week"><h3>Últimos 7 dias</h3>{week.map(d=><button key={d.date} onClick={()=>selectDate(d.date)} aria-current={date===d.date}><span><b>{new Date(d.date+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short"})}</b><small>{d.recorded?fmt(d.totalMl):"Sem registro"}</small></span><LiquidGlass ratio={d.totalMl/WATER_GOAL_ML}/></button>)}<button className="carafe-trend-link" onClick={()=>{setView("tendencias");playHealthFeedback("open")}}><History size={16}/> Ver tendências <ChevronRight size={16}/></button></aside>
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
