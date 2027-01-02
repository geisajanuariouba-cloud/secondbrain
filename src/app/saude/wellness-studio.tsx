"use client";
import {useState,useEffect,useId} from "react";
import {motion} from "framer-motion";
import {Moon,Smile,SmilePlus,Frown,Meh,Laugh,Footprints,HeartPulse,CalendarDays,ChevronLeft,ChevronRight,Check,Pencil} from "lucide-react";
import {average,bounds,shiftDay,sleepHoursBetween,within,type CheckIn,type Period} from "@/lib/health-overview";
import {todayLocalISO} from "@/lib/date-utils";
import {playHealthFeedback} from "@/lib/health-feedback";
import {useHealthReducedMotion} from "@/lib/use-health-motion";
import "./wellness-studio.css";
type Key="sleep"|"energy"|"mood"|"stress"|"steps"|"heartRate";
const fields:Record<Key,{name:string;unit:string;color:string;max?:number}>={
 sleep:{name:"Sono",unit:"h",color:"#7ea7c9"},
 energy:{name:"Energia percebida",unit:"/10",color:"#8859ca",max:10},
 mood:{name:"Humor",unit:"/5",color:"#53a99a",max:5},
 stress:{name:"Estresse percebido",unit:"/10",color:"#c5789f",max:10},
 steps:{name:"Passos",unit:"",color:"#4888b5"},
 heartRate:{name:"Frequência cardíaca",unit:"bpm",color:"#c66574"},
};
const moods=[{label:"Mal",Icon:Frown},{label:"Mais ou menos",Icon:Meh},{label:"Bem",Icon:Smile},{label:"Muito bem",Icon:SmilePlus},{label:"Ótimo",Icon:Laugh}];
const labels:Record<Period,string>={today:"Hoje",week:"7 dias",month:"30 dias",year:"Ano",all:"Tudo"};
const fmt=(v:number|undefined|null)=>v==null?"—":v.toLocaleString("pt-BR",{maximumFractionDigits:1});
const dateLabel=(v:string)=>new Date(v+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"}).replace(".","");
const fullDate=(v:string)=>new Date(v+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"});
type Range={start:string;end:string;label:string};
type Props={day:string;period:Period;setPeriod:(p:Period)=>void;setDay:(d:string)=>void;current?:CheckIn;records:CheckIn[];ranges:Range[];start:string;end:string;example:boolean;onSave:(draft:Record<string,string>)=>boolean};
const draftFor=(current?:CheckIn)=>Object.fromEntries([...Object.keys(fields).map(key=>[key,current?.[key as Key]?.toString()??""]),["sleepStart",current?.sleepStart??""],["sleepEnd",current?.sleepEnd??""],["note",current?.note??""]]);
const timeMinutes=(v:string)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?Number(v.slice(0,2))*60+Number(v.slice(3)):null;
function SleepClock({value,start,end}:{value?:number;start:string;end:string}){
 const reduce=useHealthReducedMotion(),minutes=value==null?null:Math.round(value*60),from=timeMinutes(start),to=timeMinutes(end);
 // The artwork's semicircle is a 24-hour clock (midnight to midnight).
 // Mark bedtime/wake only where actually entered; no invented timestamps.
 const point=(fraction:number,r=1)=>({x:Number((876+542*r*Math.cos(Math.PI*(1-fraction))).toFixed(2)),y:Number((709-495*r*Math.sin(Math.PI*(1-fraction))).toFixed(2))});
 const segment=(a:number,b:number)=>{const start=point(a),end=point(b);return "M "+start.x+" "+start.y+" A 542 495 0 0 1 "+end.x+" "+end.y};
 const known=from!==null&&to!==null&&from!==to;
 const segments=known?(from!<to!?[[from!/1440,to!/1440]]:[[from!/1440,1],[0,to!/1440]]):[];
 return <figure className="ws-clock" aria-label={minutes==null?"Sono ainda não registrado":minutes+" minutos de sono registrado"}>
  <svg viewBox="0 115 1536 909" role="img" aria-label={known?"Horário registrado: "+start+" até "+end:"Relógio ilustrado do sono"}>
   <image href="/health/wellness-horizon-r9.webp" x="0" y="0" width="1536" height="1024"/>
   {Array.from({length:25},(_,i)=>{const a=point(i/24,.935),b=point(i/24,.995);return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#3e475d" strokeWidth={i%6===0?3:1.7} opacity=".8"/>})}
   {[{fraction:0,label:"0h"},{fraction:.5,label:"12h"},{fraction:1,label:"24h"}].map(({fraction,label})=>{const pos=point(fraction,1.055);return <text key={label} x={pos.x} y={pos.y+(fraction===.5?-6:32)} textAnchor="middle" fill="#293449" fontSize="34" fontWeight="500">{label}</text>})}
   {segments.map(([a,b],i)=><motion.path key={i} d={segment(a,b)} stroke="#487da5" strokeWidth="17" strokeLinecap="round" fill="none" initial={reduce?false:{pathLength:0}} animate={{pathLength:1}} transition={{duration:reduce?0:.5}}/>)}
   {([[from,start],[to,end]] as [number|null,string][]).map(([n,label],i)=>{if(n===null)return null;const p=point(n/1440),raw=point(n/1440,1.13),x=Math.max(258,Math.min(1442,raw.x)),y=Math.max(150,Math.min(746,raw.y));return <g key={i}><line x1={p.x} y1={p.y} x2={x} y2={y} stroke="#487da5" strokeWidth="3"/><circle cx={p.x} cy={p.y} r="15" fill="white" stroke="#28669c" strokeWidth="5"/><rect x={x-74} y={y-27} width="148" height="50" rx="24" fill="#e8f0f7"/><text x={x} y={y+9} textAnchor="middle" fontWeight="700" fill="#173f67" fontSize="34">{label.replace(":","h")}</text></g>})}
  </svg>
  <figcaption className="ws-clock-number"><Moon size={20}/><span>Sono registrado: <strong>{minutes==null?"—":Math.floor(minutes/60)+"h"+String(minutes%60).padStart(2,"0")}</strong></span></figcaption>
 </figure>
}
function chartValue(r:CheckIn,k:Key){const v=r[k];return v==null?undefined:k==="energy"||k==="stress"?v*2:v}
function Chart({records,day,period,kind,onDay}:{records:CheckIn[];day:string;period:Period;kind:"duo"|Key;onDay:(day:string)=>void}){
 const id=useId().replace(/:/g,""),reduce=useHealthReducedMotion(),earliest=records.map(r=>r.date).sort()[0];
 const [start,end]=bounds(period,day,earliest);
 const span=Math.max(1,Math.round((Date.parse(end+"T12:00:00Z")-Date.parse(start+"T12:00:00Z"))/864e5)+1),size=span<=7?1:Math.ceil(span/12);
 const buckets=Array.from({length:Math.ceil(span/size)},(_,i)=>{const from=shiftDay(start,i*size),to=shiftDay(start,Math.min(span-1,(i+1)*size-1)),rows=records.filter(r=>within(r.date,from,to));return {from,to,sleep:average(rows.map(r=>chartValue(r,kind==="duo"?"sleep":kind))),energy:kind==="duo"?average(rows.map(r=>chartValue(r,"energy"))):null,label:size===1?dateLabel(from):dateLabel(from)+"–"+dateLabel(to)}});
 const f=fields[kind==="duo"?"sleep":kind],max=f.max??Math.max(kind==="duo"||kind==="sleep"?10:1,...buckets.map(x=>x.sleep??0)),ceiling=kind==="duo"||kind==="sleep"?Math.ceil(max/2)*2:max;
 const left=53,right=kind==="duo"?900:932,top=17,bottom=151,width=right-left,w=width/Math.max(1,buckets.length),barWidth=Math.min(95,w*.67);
 const x=(i:number)=>left+(i+.5)*w,y=(v:number,m=ceiling)=>bottom-Math.min(1,v/m)*(bottom-top);
 let line="",segments:string[]=[];buckets.forEach((b,i)=>{if(b.energy==null){if(line){segments.push(line);line=""}}else line+=(line?" L":"M")+x(i)+" "+y(b.energy,10)});if(line)segments.push(line);
 const any=buckets.some(b=>b.sleep!==null||b.energy!==null);
 return <div className="ws-chart-wrap">
  <div className="ws-svg-chart"><svg viewBox="0 0 950 200" role="img" aria-label={kind==="duo"?"Sono e energia percebida por período":f.name+" por período"}><defs><linearGradient id={id+"bar"} x1="0" x2="0" y1="0" y2="1"><stop stopColor={f.color}/><stop offset="1" stopColor={f.color} stopOpacity=".77"/></linearGradient></defs>
   {Array.from({length:6},(_,i)=>{const val=ceiling*(5-i)/5,pos=top+(bottom-top)*i/5;return <g key={i}><line x1={left} x2={right} y1={pos} y2={pos} stroke="currentColor" strokeOpacity=".17"/><text textAnchor="end" x={left-10} y={pos+4} fontSize="12" fill="currentColor">{fmt(val)}{f.unit==="h"?"h":""}</text>{kind==="duo"&&<text x={right+9} y={pos+4} fontSize="12" fill="#8859ca">{10-i*2}</text>}</g>})}
   <path d={"M"+left+" "+top+" V"+bottom+" H"+right} stroke="currentColor" strokeOpacity=".4" fill="none"/>
   {buckets.map((b,i)=><g key={b.from}>{b.sleep!==null&&<motion.rect x={x(i)-barWidth/2} width={barWidth} y={y(b.sleep)} height={Math.max(1,bottom-y(b.sleep))} rx="3" fill={"url(#"+id+"bar)"} stroke={f.color} strokeOpacity=".7" initial={reduce?false:{opacity:.3}} animate={{opacity:1}}/>}<text x={x(i)} y={bottom+17} textAnchor="middle" fontSize="12" fill="currentColor">{size===1?new Date(b.from+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short"}).replace(".",""):b.label}</text>{size===1&&<text x={x(i)} y={bottom+32} textAnchor="middle" fontSize="12" fill="currentColor">{b.label}</text>}</g>)}
   {segments.map((d,i)=><path key={i} d={d} fill="none" stroke="#8859ca" strokeWidth="2.4" strokeLinejoin="round"/>)}
   {buckets.map((b,i)=>b.energy!==null&&<circle key={b.from} cx={x(i)} cy={y(b.energy,10)} r="5" fill="var(--ws-surface)" stroke="#8859ca" strokeWidth="2"/>)}
   {buckets.map((b,i)=><rect role="button" tabIndex={0} key={"hit"+i} x={left+i*w} y={top} width={w} height={bottom-top} fill="transparent" aria-label={b.label+": "+f.name+" "+fmt(b.sleep)+" "+f.unit+(b.energy!==null?", energia "+fmt(b.energy)+"/10":"")} onClick={()=>onDay(b.to)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onDay(b.to)}}}><title>{b.label+" • "+f.name+": "+fmt(b.sleep)+" "+f.unit+(b.energy!==null?" • Energia "+fmt(b.energy)+"/10":"")}</title></rect>)}
  </svg>{!any&&<span className="ws-chart-empty">Sem registros no período.</span>}</div>
  <div className="ws-legend"><span><i style={{background:f.color}}/>{f.name}{kind==="duo"?" (h)":""}</span>{kind==="duo"&&<span><i className="ws-line-key"/>Energia percebida (/10)</span>}</div>
 </div>
}
export default function WellnessStudio({day,setDay,current,records,example,onSave}:Props){
 const today=todayLocalISO(),[historyPeriod,setHistoryPeriod]=useState<Period>("week"),[metric,setMetric]=useState<"duo"|Key>("duo");
 const [draft,setDraft]=useState<Record<string,string>>(()=>draftFor(current)),[feedback,setFeedback]=useState("");
 const stamp=JSON.stringify(current??null);
 useEffect(()=>{setDraft(draftFor(current));setFeedback("")},[day,stamp]);
 const set=(key:string,v:string)=>{setDraft(p=>{const next={...p,[key]:v};if(key==="sleep"){next.sleepStart="";next.sleepEnd=""}else if(key==="sleepStart"||key==="sleepEnd"){const duration=sleepHoursBetween(next.sleepStart,next.sleepEnd);if(duration!==null)next.sleep=String(Math.round(duration*100)/100)}return next});setFeedback("");playHealthFeedback("select")};
 const numeric=(key:Key)=>draft[key]!==""&&Number.isFinite(Number(draft[key]))?Number(draft[key]):undefined;
 const choose=(d:string)=>{if(d&&d<=today){setDay(d);playHealthFeedback("select")}};
 function submit(){if(!Object.keys(draft).some(k=>draft[k]!==draftFor(current)[k])){setFeedback("Nenhuma alteração para salvar.");return}if(onSave(draft))setFeedback("Registro salvo.");else setFeedback("Não foi possível salvar. Tente novamente.")}
 return <section id="bem-estar" className="ws-studio ws-r9" aria-label="Bem-estar">
 <form className="ws-entry" onSubmit={e=>{e.preventDefault();submit()}}>
 <div className="ws-main">
 <section className="ws-sleep">
 <header className="ws-day-header"><div><span>CHECK-IN DIÁRIO</span><h2>{day===today?"Bem-estar de hoje":fullDate(day)}</h2><i/></div><div className="ws-date-control"><button type="button" aria-label="Dia anterior" onClick={()=>choose(shiftDay(day,-1))}><ChevronLeft size={17}/></button><label className="ws-date-input" title="Selecionar data"><CalendarDays size={18}/><input aria-label="Dia do bem-estar" type="date" value={day} max={today} onChange={e=>choose(e.target.value)}/></label><button type="button" aria-label="Próximo dia" disabled={day>=today} onClick={()=>choose(shiftDay(day,1))}><ChevronRight size={17}/></button>{day!==today&&<button type="button" onClick={()=>choose(today)}>Hoje</button>}</div></header>
 <SleepClock value={numeric("sleep")} start={draft.sleepStart} end={draft.sleepEnd}/>
 <div className="ws-time-entry"><label>Dormi às <input type="time" aria-label="Horário em que dormiu" value={draft.sleepStart} onChange={e=>set("sleepStart",e.target.value)}/></label><label>Acordei às <input type="time" aria-label="Horário em que acordou" value={draft.sleepEnd} onChange={e=>set("sleepEnd",e.target.value)}/></label><label className="ws-sleep-input">Horas dormidas <input aria-label="Horas dormidas" type="number" min="0" max="24" step="any" inputMode="decimal" value={draft.sleep} onChange={e=>set("sleep",e.target.value)} placeholder="—"/><span>h</span></label></div>
 </section>
 <section className="ws-feeling"><h2>Como você se sente hoje?</h2>
 <div className="ws-mood-picker" role="group" aria-label="Humor">{moods.map(({label,Icon},i)=><button type="button" key={label} aria-pressed={numeric("mood")===i+1} aria-label={"Humor "+(i+1)+" de 5: "+label} onClick={()=>set("mood",String(i+1))}><span><Icon size={32} strokeWidth={1.9}/></span><small>{label}</small></button>)}</div>
 {([{key:"energy",name:"Energia"},{key:"stress",name:"Estresse percebido"}] as const).map(({key,name})=>{const n=numeric(key),value=n==null?undefined:n*2;return <div className="ws-slider" key={key}><label htmlFor={"ws-"+key}>{name}</label><div><input id={"ws-"+key} type="range" min={1} max={10} step={1} aria-label={name} aria-valuetext={value==null?"Não registrado":value+" de 10"} value={value??5} style={{"--ws-progress":((value??5)-1)/9*100+"%"} as React.CSSProperties} onChange={e=>set(key,String(Number(e.target.value)/2))} onPointerUp={e=>{if(value==null)set(key,String(Number(e.currentTarget.value)/2))}}/><output>{value==null?"—":fmt(value)} / 10</output></div></div>})}
 <button className="ws-primary" type="submit"><Check size={23}/> Salvar registro</button>{feedback&&<span className="ws-saved" role="status">{feedback}</span>}</section></div>
 <section className="ws-history"><header><h2>{historyPeriod==="week"?"Últimos 7 dias":historyPeriod==="today"?"Registro do dia":"Evolução no período"}</h2><div><select aria-label="Métrica do gráfico" value={metric} onChange={e=>{setMetric(e.target.value as "duo"|Key);playHealthFeedback("select")}}><option value="duo">Sono + energia</option>{(Object.keys(fields) as Key[]).map(k=><option key={k} value={k}>{fields[k].name}</option>)}</select><select aria-label="Período do bem-estar" value={historyPeriod} onChange={e=>{setHistoryPeriod(e.target.value as Period);playHealthFeedback("select")}}>{(Object.keys(labels) as Period[]).map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></div></header><Chart records={records} day={day} period={historyPeriod} kind={metric} onDay={choose}/></section>
 <section className="ws-motion"><label><Footprints size={23}/><span>Passos <small>(opcional)</small></span><input type="number" min="0" max="100000" value={draft.steps} onChange={e=>set("steps",e.target.value)} placeholder="Ex.: 8.500"/></label><label><HeartPulse size={23}/><span>Frequência cardíaca <small>(opcional)</small></span><input type="number" min="1" max="300" value={draft.heartRate} onChange={e=>set("heartRate",e.target.value)} placeholder="—"/></label><label className="ws-note-field"><Pencil size={23}/><span>Notas pessoais <small>(opcional)</small></span><textarea maxLength={1000} value={draft.note} onChange={e=>set("note",e.target.value)} placeholder="Como foi o seu dia?"/></label></section>
 </form>
 </section>
}
