"use client";
import {useMemo,useState,useId} from "react";
import {motion} from "framer-motion";
import {Moon,Sun,Smile,Zap,Activity,Footprints,HeartPulse,CalendarDays,ChevronLeft,ChevronRight,Plus,ArrowRight,Check} from "lucide-react";
import {average,shiftDay,within,type CheckIn,type Period} from "@/lib/health-overview";
import {todayLocalISO} from "@/lib/date-utils";
import {playHealthFeedback} from "@/lib/health-feedback";
import {useHealthReducedMotion} from "@/lib/use-health-motion";
import "./wellness-studio.css";
type Key=Exclude<keyof CheckIn,"date"|"note">;
const fields=[
 {key:"sleep",name:"Sono",unit:"h",color:"#777ae8",Icon:Moon,max:24},
 {key:"energy",name:"Energia",unit:"/5",color:"#db8c26",Icon:Zap,max:5},
 {key:"mood",name:"Humor",unit:"/5",color:"#2a947e",Icon:Smile,max:5},
 {key:"stress",name:"Estresse",unit:"/5",color:"#cd6a93",Icon:Activity,max:5},
 {key:"steps",name:"Passos",unit:"",color:"#278cb7",Icon:Footprints,max:undefined},
 {key:"heartRate",name:"Frequência cardíaca",unit:"bpm",color:"#ca646b",Icon:HeartPulse,max:undefined}
] as const;
const labels:Record<Period,string>={today:"Hoje",week:"Semana",month:"Mês",year:"Ano",all:"Tudo"};
const fmt=(v:number|undefined|null)=>v==null?"—":v.toLocaleString("pt-BR",{maximumFractionDigits:1});
const dateLabel=(v:string)=>new Date(v+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"}).replace(".","");
const fullDate=(v:string)=>new Date(v+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"});
type Range={start:string;end:string;label:string};
type Props={day:string;period:Period;setPeriod:(p:Period)=>void;setDay:(d:string)=>void;current?:CheckIn;records:CheckIn[];ranges:Range[];start:string;end:string;example:boolean;onEdit:(field?:Key,value?:number)=>void};
function SleepClock({value}:{value?:number}){
 const id=useId().replace(/:/g,""),reduce=useHealthReducedMotion();
 const n=value==null?0:Math.max(0,Math.min(1,value/24));const minutes=value==null?null:Math.round(value*60);
 return <div className="ws-clock"><svg viewBox="0 0 280 280" aria-hidden="true">
  <defs><radialGradient id={id+"glow"}><stop stopColor="#b3b8ff" stopOpacity=".7"/><stop offset="1" stopColor="#819de6" stopOpacity="0"/></radialGradient><linearGradient id={id+"arc"} x1="0" y1="1" x2="1" y2="0"><stop stopColor="#9aa3ff"/><stop offset="1" stopColor="#3b7ed2"/></linearGradient><linearGradient id={id+"moon"} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#eff5ff"/><stop offset=".65" stopColor="#9ca6e9"/><stop offset="1" stopColor="#7782bd"/></linearGradient></defs>
  <circle cx="140" cy="140" r="112" fill={"url(#"+id+"glow)"}/><circle cx="140" cy="140" r="112" fill="none" stroke="currentColor" strokeOpacity=".09" strokeWidth="18"/>
  {Array.from({length:48},(_,i)=>{const a=i*Math.PI/24-Math.PI/2,major=i%4===0;return <line key={i} x1={+(140+Math.cos(a)*(major?124:129)).toFixed(3)} y1={+(140+Math.sin(a)*(major?124:129)).toFixed(3)} x2={+(140+Math.cos(a)*135).toFixed(3)} y2={+(140+Math.sin(a)*135).toFixed(3)} stroke="currentColor" strokeOpacity={major?.48:.18} strokeWidth={major?2:1} strokeLinecap="round"/>})}
  <motion.circle cx="140" cy="140" r="112" stroke={"url(#"+id+"arc)"} strokeWidth="18" strokeLinecap="round" transform="rotate(-90 140 140)" fill="none" initial={false} animate={{pathLength:n}} transition={reduce?{duration:0}:{type:"spring",stiffness:120,damping:24}}/>
  <g opacity=".88"><path d="M145 65c-36 11-45 45-24 67 17 18 38 14 51 6-7 21-28 37-54 34-29-3-50-26-48-55 1-32 33-57 75-52z" fill={"url(#"+id+"moon)"}/><circle cx="180" cy="76" r="3" fill="#a7b9ef"/><circle cx="205" cy="111" r="2.6" fill="#a7b9ef"/><circle cx="177" cy="42" r="2" fill="#d7e0ff"/></g>
 </svg><div className="ws-clock-number"><small>Horas de sono</small><strong>{minutes==null?"—":Math.floor(minutes/60)}{minutes!=null&&<span>h {String(minutes%60).padStart(2,"0")}<small>min</small></span>}</strong><span>{minutes==null?"Ainda não registrado":"Duração registrada"}</span></div></div>
}
export default function WellnessStudio({day,period,setPeriod,setDay,current,records,ranges,start,end,example,onEdit}:Props){
 const reduce=useHealthReducedMotion(),today=todayLocalISO(),[metric,setMetric]=useState<Key>("sleep"), f=fields.find(x=>x.key===metric)??fields[0];
 const weekEnd=day<shiftDay(today,-6)?day:today,week=Array.from({length:7},(_,i)=>shiftDay(weekEnd,i-6));
 const index=useMemo(()=>new Map(records.map(x=>[x.date,x])),[records]),inside=records.filter(r=>within(r.date,start,end));
 const series=ranges.map(r=>({label:r.label,date:r.end,value:average(records.filter(c=>within(c.date,r.start,r.end)).map(c=>c[metric]))}));
 const maximum=Math.max(f.max??1,...series.map(x=>x.value??0)),mean=average(inside.map(r=>r[metric]));
 const n=inside.filter(x=>typeof x[metric]==="number"&&Number.isFinite(x[metric])).length;
 const choose=(d:string)=>{if(d&&d<=today){setDay(d);playHealthFeedback("select")}};
 return <section id="bem-estar" className="ws-studio" aria-label="Bem-estar">
  <header className="ws-toolbar"><div className="ws-date-label"><CalendarDays size={19}/><div><strong>{fullDate(day)}</strong><small>{example?"Modo exemplo":"Seu registro pessoal"}</small></div></div><div className="ws-date-control"><button type="button" aria-label="Dia anterior" onClick={()=>choose(shiftDay(day,-1))}><ChevronLeft size={18}/></button><input aria-label="Dia do bem-estar" type="date" value={day} max={today} onChange={e=>choose(e.target.value)}/><button type="button" aria-label="Próximo dia" disabled={day>=today} onClick={()=>choose(shiftDay(day,1))}><ChevronRight size={18}/></button><button className="ws-today" type="button" disabled={day===today} onClick={()=>choose(today)}>Hoje</button></div></header>
  <div className="ws-week" aria-label="Dias do diário">{week.map(d=>{const record=index.get(d);return <button type="button" key={d} aria-pressed={d===day} aria-label={dateLabel(d)+(record?", dia registrado":", sem registro")} onClick={()=>choose(d)}><span>{new Date(d+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short"}).replace(".","")}</span><b>{d.slice(-2)}</b><div className="ws-day-bars" aria-hidden="true">{fields.slice(1,4).map(({key,color})=><i key={key} style={{background:record?.[key]!=null?color:undefined,opacity:record?.[key]!=null?Math.max(.3,(record[key]??0)/5):.2}}/>)}</div></button>})}</div>
  <div className="ws-main">
   <section className="ws-sleep"><div className="ws-section-title"><Moon size={21}/><h2>Sono</h2><button type="button" aria-label="Registrar sono" onClick={()=>onEdit("sleep")}><Plus size={18}/></button></div><SleepClock value={current?.sleep}/><div className="ws-sleep-caption"><span><span className="ws-dot"/> Registro manual</span><button type="button" onClick={()=>onEdit("sleep")}>{current?.sleep==null?"Registrar sono":"Editar registro"} <ArrowRight size={14}/></button></div></section>
   <section className="ws-feeling"><div className="ws-section-title"><Sun size={21}/><h2>Como você se sentiu?</h2></div><div className="ws-feeling-list">{fields.slice(1,4).map(({key,name,color,Icon})=><div key={key} className="ws-feeling-row" style={{"--ws-accent":color} as React.CSSProperties}><div><span className="ws-feel-icon"><Icon size={23}/></span><div><b>{name}</b><small>{current?.[key]==null?"Sem registro":"Escala pessoal"}</small></div><strong>{fmt(current?.[key])}<small>/5</small></strong></div><div className="ws-scale" role="group" aria-label={name}>{[1,2,3,4,5].map(v=><button key={v} type="button" aria-pressed={current?.[key]===v} aria-label={name+" "+v+" de 5"} data-fill={current?.[key]!=null&&v<=current[key]!} onClick={()=>onEdit(key,v)}>{v}</button>)}</div></div>)}</div><button className="ws-primary" type="button" onClick={()=>onEdit()}><Plus size={17}/> Registrar dia</button></section>
   <section className="ws-motion"><div className="ws-section-title"><Footprints size={20}/><h2>Atividade</h2></div><button className="ws-vital" type="button" onClick={()=>onEdit("steps")}><span className="ws-vital-icon"><Footprints size={26}/></span><span><small>Passos</small><b>{fmt(current?.steps)}</b></span><Plus size={15}/></button><button className="ws-vital ws-heart" type="button" onClick={()=>onEdit("heartRate")}><span className="ws-vital-icon"><HeartPulse size={28}/></span><span><small>Frequência cardíaca</small><b>{fmt(current?.heartRate)}<small>{current?.heartRate!=null?" bpm":""}</small></b></span><Plus size={15}/></button><div className="ws-note"><span><Check size={16}/> Observação do dia</span><p>{current?.note||"Nenhuma anotação."}</p><button type="button" onClick={()=>onEdit()}>{current?.note?"Editar":"Adicionar anotação"} <ArrowRight size={14}/></button></div></section>
  </div>
  <section className="ws-insight"><header><div><span style={{color:f.color}}><f.Icon size={19}/></span><div><h2>Evolução no período</h2><small>{dateLabel(start)} – {dateLabel(end)}</small></div></div><div className="ws-period" role="group" aria-label="Período do bem-estar">{(Object.keys(labels) as Period[]).map(p=><button key={p} type="button" aria-pressed={period===p} onClick={()=>{setPeriod(p);playHealthFeedback("select")}}>{labels[p]}</button>)}</div></header>
   <div className="ws-trend-layout"><div className="ws-metric-picker" role="group" aria-label="Métrica do gráfico">{fields.map(({key,name,color,Icon})=><button key={key} type="button" aria-pressed={metric===key} onClick={()=>{setMetric(key);playHealthFeedback("select")}}><Icon size={17} style={{color}}/>{name}</button>)}</div><div className="ws-chart-summary"><small>{f.name} média</small><strong style={{color:f.color}}>{fmt(mean)}<span>{mean!=null?f.unit:""}</span></strong><span>{n} {n===1?"registro":"registros"} no período</span></div><div className="ws-chart" role="group" aria-label={f.name+" por período"}><div className="ws-grid-lines" aria-hidden="true">{[0,1,2,3].map(i=><i key={i} style={{top:i*33.33+"%"}}/>)}</div><div className="ws-bars">{series.map((x,i)=><button key={x.date+i} aria-label={x.label+": "+(x.value==null?"sem registro":fmt(x.value)+" "+f.unit)} title={x.label+" · "+fmt(x.value)+" "+f.unit} type="button" onClick={()=>choose(x.date)}><div className="ws-bar-tube"><motion.i initial={false} animate={{height:(x.value==null?0:Math.min(100,x.value/maximum*100))+"%"}} transition={reduce?{duration:0}:{type:"spring",stiffness:130,damping:23}} style={{background:f.color}}/>{x.value==null&&<span>—</span>}</div><small>{x.label}</small></button>)}</div>{!n&&<div className="ws-chart-empty">Sem registros neste período</div>}</div></div>
  </section>
 </section>
}
