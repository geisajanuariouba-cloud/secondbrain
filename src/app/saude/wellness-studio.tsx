"use client";
import {useMemo,useState,useEffect,useId} from "react";
import {motion} from "framer-motion";
import {Moon,Sun,Smile,SmilePlus,Frown,Meh,Laugh,Zap,Activity,Footprints,HeartPulse,CalendarDays,ChevronLeft,ChevronRight,Check,CloudMoon,Sunrise} from "lucide-react";
import {average,shiftDay,within,type CheckIn,type Period} from "@/lib/health-overview";
import {todayLocalISO} from "@/lib/date-utils";
import {playHealthFeedback} from "@/lib/health-feedback";
import {useHealthReducedMotion} from "@/lib/use-health-motion";
import "./wellness-studio.css";
type Key=Exclude<keyof CheckIn,"date"|"note">;
const fields=[
 {key:"sleep",name:"Sono",unit:"h",color:"#777ae8",Icon:Moon,max:24},
 {key:"energy",name:"Energia",unit:"/5",color:"#d79a37",Icon:Zap,max:5},
 {key:"mood",name:"Humor",unit:"/5",color:"#2a947e",Icon:Smile,max:5},
 {key:"stress",name:"Estresse",unit:"/5",color:"#cd6a93",Icon:Activity,max:5},
 {key:"steps",name:"Passos",unit:"",color:"#278cb7",Icon:Footprints,max:undefined},
 {key:"heartRate",name:"Frequência cardíaca",unit:"bpm",color:"#ca646b",Icon:HeartPulse,max:undefined}
] as const;
const moods=[{label:"Mal",Icon:Frown},{label:"Mais ou menos",Icon:Meh},{label:"Bem",Icon:Smile},{label:"Muito bem",Icon:SmilePlus},{label:"Ótimo",Icon:Laugh}];
const labels:Record<Period,string>={today:"Hoje",week:"Semana",month:"Mês",year:"Ano",all:"Tudo"};
const fmt=(v:number|undefined|null)=>v==null?"—":v.toLocaleString("pt-BR",{maximumFractionDigits:1});
const dateLabel=(v:string)=>new Date(v+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"}).replace(".","");
const fullDate=(v:string)=>new Date(v+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"});
type Range={start:string;end:string;label:string};
type Props={day:string;period:Period;setPeriod:(p:Period)=>void;setDay:(d:string)=>void;current?:CheckIn;records:CheckIn[];ranges:Range[];start:string;end:string;example:boolean;onSave:(draft:Record<string,string>)=>boolean};
const draftFor=(current?:CheckIn)=>Object.fromEntries([...fields.map(f=>[f.key,current?.[f.key]?.toString()??""]),["note",current?.note??""]]);
function SleepClock({value}:{value?:number}){
 const id=useId().replace(/:/g,""),reduce=useHealthReducedMotion();
 const n=value==null?0:Math.max(0,Math.min(1,value/24)),minutes=value==null?null:Math.round(value*60);
 return <figure className="ws-clock" aria-label={minutes==null?"Sono ainda não registrado":minutes+" minutos de sono registrado"}>
  <svg viewBox="0 0 500 270" aria-hidden="true">
   <defs><clipPath id={id+"sky"}><path d="M22 245 A228 228 0 0 1 478 245 Z"/></clipPath><linearGradient id={id+"arc"} x1="0" y1="0" x2="1" y2="0"><stop stopColor="#f4ae75"/><stop offset=".5" stopColor="#8c9de5"/><stop offset="1" stopColor="#4478aa"/></linearGradient></defs>
   <image href="/health/wellness-horizon.webp" x="22" y="17" width="456" height="228" preserveAspectRatio="xMidYMid slice" clipPath={"url(#"+id+"sky)"}/>
   <path d="M22 245 A228 228 0 0 1 478 245" fill="none" stroke="currentColor" strokeWidth="1.8" opacity=".3"/>
   {Array.from({length:25},(_,i)=>{const a=Math.PI-i*Math.PI/24;return <line key={i} x1={+(250+Math.cos(a)*219).toFixed(2)} y1={+(245-Math.sin(a)*219).toFixed(2)} x2={+(250+Math.cos(a)*226).toFixed(2)} y2={+(245-Math.sin(a)*226).toFixed(2)} stroke="#f7fbff" strokeWidth={i%6===0?2:1} opacity={i%6===0?.88:.48}/>})}
   <motion.path d="M22 245 A228 228 0 0 1 478 245" stroke={"url(#"+id+"arc)"} strokeWidth="7" strokeLinecap="round" fill="none" initial={false} animate={{pathLength:n}} transition={reduce?{duration:0}:{type:"spring",stiffness:95,damping:21}}/>
  </svg>
  <div className="ws-horizon-labels"><span><Sunrise size={14}/> 0h</span><span>24h <CloudMoon size={14}/></span></div>
  <figcaption className="ws-clock-number"><Moon size={21}/><div><small>Sono registrado</small><strong>{minutes==null?"—":Math.floor(minutes/60)}{minutes!=null&&<span>h {String(minutes%60).padStart(2,"0")}</span>}</strong></div></figcaption>
 </figure>
}
export default function WellnessStudio({day,period,setPeriod,setDay,current,records,ranges,start,end,example,onSave}:Props){
 const reduce=useHealthReducedMotion(),today=todayLocalISO(),[metric,setMetric]=useState<Key>("sleep"),f=fields.find(x=>x.key===metric)??fields[0];
 const [draft,setDraft]=useState<Record<string,string>>(()=>draftFor(current)),[feedback,setFeedback]=useState("");
 const stamp=JSON.stringify(current??null);
 useEffect(()=>{setDraft(draftFor(current));setFeedback("")},[day,stamp]);
 const set=(key:string,v:string)=>{setDraft(p=>({...p,[key]:v}));setFeedback("");playHealthFeedback("select")};
 const numeric=(key:Key)=>draft[key]!==""&&Number.isFinite(Number(draft[key]))?Number(draft[key]):undefined;
 const weekEnd=day<shiftDay(today,-6)?day:today,week=Array.from({length:7},(_,i)=>shiftDay(weekEnd,i-6));
 const index=useMemo(()=>new Map(records.map(x=>[x.date,x])),[records]),inside=records.filter(r=>within(r.date,start,end));
 const series=ranges.map(r=>({label:r.label,date:r.end,value:average(records.filter(c=>within(c.date,r.start,r.end)).map(c=>c[metric]))}));
 const maximum=Math.max(f.max??1,...series.map(x=>x.value??0)),mean=average(inside.map(r=>r[metric]));
 const n=inside.filter(x=>typeof x[metric]==="number"&&Number.isFinite(x[metric])).length;
 const choose=(d:string)=>{if(d&&d<=today){setDay(d);playHealthFeedback("select")}};
 function submit(){const changed=Object.keys(draft).some(k=>draft[k]!==draftFor(current)[k]);if(!changed){setFeedback("Nenhuma alteração para salvar.");return} if(onSave(draft))setFeedback("Registro salvo.");else setFeedback("Não foi possível salvar. Tente novamente.");}
 return <section id="bem-estar" className="ws-studio ws-r8" aria-label="Bem-estar">
 <header className="ws-toolbar"><div className="ws-date-label"><CalendarDays size={19}/><div><strong>{fullDate(day)}</strong><small>{example?"Modo exemplo":"Seu registro pessoal"}</small></div></div><div className="ws-date-control"><button type="button" aria-label="Dia anterior" onClick={()=>choose(shiftDay(day,-1))}><ChevronLeft size={18}/></button><input aria-label="Dia do bem-estar" type="date" value={day} max={today} onChange={e=>choose(e.target.value)}/><button type="button" aria-label="Próximo dia" disabled={day>=today} onClick={()=>choose(shiftDay(day,1))}><ChevronRight size={18}/></button><button className="ws-today" type="button" disabled={day===today} onClick={()=>choose(today)}>Hoje</button></div></header>
 <div className="ws-week" aria-label="Dias do diário">{week.map(d=>{const record=index.get(d);return <button type="button" key={d} aria-pressed={d===day} aria-label={dateLabel(d)+(record?", dia registrado":", sem registro")} onClick={()=>choose(d)}><span>{new Date(d+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short"}).replace(".","")}</span><b>{d.slice(-2)}</b><div className="ws-day-bars" aria-hidden="true">{fields.slice(1,4).map(({key,color})=><i key={key} style={{background:record?.[key]!=null?color:undefined,opacity:record?.[key]!=null?Math.max(.3,(record[key]??0)/5):.2}}/>)}</div></button>})}</div>
 <form className="ws-entry" onSubmit={e=>{e.preventDefault();submit()}}>
 <div className="ws-main">
 <section className="ws-sleep"><div className="ws-section-title"><Moon size={20}/><h2>Sono</h2></div><SleepClock value={numeric("sleep")}/><label className="ws-sleep-input">Horas dormidas <input type="number" min="0" max="24" step=".1" inputMode="decimal" value={draft.sleep} onChange={e=>set("sleep",e.target.value)} placeholder="—"/><span>h</span></label></section>
 <section className="ws-feeling"><div className="ws-section-title"><Sun size={20}/><h2>Como você se sente?</h2></div>
 <div className="ws-mood-picker" role="group" aria-label="Humor">{moods.map(({label,Icon},i)=><button type="button" key={label} aria-pressed={numeric("mood")===i+1} aria-label={"Humor "+(i+1)+" de 5: "+label} onClick={()=>set("mood",String(i+1))}><span><Icon size={26}/></span><small>{label}</small></button>)}</div>
 {([{key:"energy",name:"Energia",Icon:Zap,accent:"#d79a37"},{key:"stress",name:"Estresse percebido",Icon:Activity,accent:"#c5789f"}] as const).map(({key,name,Icon,accent})=><div className="ws-slider" key={key} style={{"--ws-accent":accent} as React.CSSProperties}><div><label><Icon size={17}/>{name}</label><strong>{fmt(numeric(key))}<small> / 5</small></strong></div><div className="ws-scale" role="group" aria-label={name}>{[1,2,3,4,5].map(v=><button key={v} type="button" aria-pressed={numeric(key)===v} aria-label={(key==="energy"?"Energia":"Estresse")+" "+v+" de 5"} data-fill={numeric(key)!=null&&v<=numeric(key)!} onClick={()=>set(key,String(v))}>{v}</button>)}</div></div>)}
 <button className="ws-primary" type="submit"><Check size={17}/> Salvar registro</button>{feedback&&<span role="status" className="ws-saved">{feedback}</span>}</section></div>
 <section className="ws-motion"><label><Footprints size={20}/><span>Passos <small>(opcional)</small></span><input type="number" min="0" max="100000" value={draft.steps} onChange={e=>set("steps",e.target.value)} placeholder="—"/></label><label><HeartPulse size={20}/><span>Frequência cardíaca <small>(opcional)</small></span><input type="number" min="1" max="300" value={draft.heartRate} onChange={e=>set("heartRate",e.target.value)} placeholder="—"/></label><label className="ws-note-field"><span>Notas pessoais <small>(opcional)</small></span><input type="text" maxLength={1000} value={draft.note} onChange={e=>set("note",e.target.value)} placeholder="Como foi seu dia?"/></label></section>
 </form>
 <section className="ws-insight"><header><div><span style={{color:f.color}}><f.Icon size={19}/></span><div><h2>Evolução no período</h2><small>{dateLabel(start)} – {dateLabel(end)}</small></div></div><div className="ws-period" role="group" aria-label="Período do bem-estar">{(Object.keys(labels) as Period[]).map(p=><button key={p} type="button" aria-pressed={period===p} onClick={()=>{setPeriod(p);playHealthFeedback("select")}}>{labels[p]}</button>)}</div></header>
 <div className="ws-trend-layout"><div className="ws-metric-picker" role="group" aria-label="Métrica do gráfico">{fields.map(({key,name,color,Icon})=><button key={key} type="button" aria-pressed={metric===key} onClick={()=>{setMetric(key);playHealthFeedback("select")}}><Icon size={17} style={{color}}/>{name}</button>)}</div><div className="ws-chart-summary"><small>{f.name} média</small><strong style={{color:f.color}}>{fmt(mean)}<span>{mean!=null?f.unit:""}</span></strong><span>{n} {n===1?"registro":"registros"} no período</span></div><div className="ws-chart" role="group" aria-label={f.name+" por período"}><div className="ws-grid-lines" aria-hidden="true">{[0,1,2,3].map(i=><i key={i} style={{top:i*33.33+"%"}}/>)}</div><div className="ws-bars">{series.map((x,i)=><button key={x.date+i} aria-label={x.label+": "+(x.value==null?"sem registro":fmt(x.value)+" "+f.unit)} title={x.label+" · "+fmt(x.value)+" "+f.unit} type="button" onClick={()=>choose(x.date)}><div className="ws-bar-tube"><motion.i initial={false} animate={{height:(x.value==null?0:Math.min(100,x.value/maximum*100))+"%"}} transition={reduce?{duration:0}:{type:"spring",stiffness:130,damping:23}} style={{background:f.color}}/>{x.value==null&&<span>—</span>}</div><small>{x.label}</small></button>)}</div>{!n&&<div className="ws-chart-empty">Sem registros neste período</div>}</div></div>
 </section>
 </section>
}
