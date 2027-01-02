"use client";
import {useEffect,useMemo,useState} from "react";
import {motion} from "framer-motion";
import {Activity,Dumbbell,Layers3,Repeat2,Scale,ArrowLeftRight,Info} from "lucide-react";
import {useHealthData} from "@/lib/health-example";
import {playHealthFeedback} from "@/lib/health-feedback";
import {useHealthReducedMotion} from "@/lib/use-health-motion";
import {aggregateTraining,MUSCLES,parseArray,type Muscle,type ManualSession,type CoachEntry,type LegacyWorkout} from "@/lib/health-overview";
import {evolutionPeriods,recordedDifference,type EvolutionPeriod,type MetricPair,type DateRange} from "@/lib/health-evolution";
import {todayLocalISO} from "@/lib/date-utils";
import {MuscleAtlas} from "./muscle-atlas";
import "./health-dashboard.css";
import "./evolution-training.css";
const keys=["academia-training-sessions-v1","academia-coach-sessions-v1","academia-logs"] as const;
type TrainingData=ReturnType<typeof aggregateTraining>;
const units={workouts:"",sets:"",reps:"",volume:" kg"};
const short=(date:string)=>new Date(date+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"2-digit"});
const dateRange=(r:DateRange)=>short(r.start)+" — "+short(r.end);
const num=(v:number|null,unit="")=>v===null?"—":v.toLocaleString("pt-BR",{maximumFractionDigits:1})+unit;
const deltaLabel=(d:number|null,unit="")=>d===null?"Sem base comparável":(d>0?"+":"")+num(d,unit);
function groupPair(a:TrainingData,b:TrainingData,muscle:Muscle){
 const ap=a.muscles[muscle],bp=b.muscles[muscle];
 return {sets:recordedDifference(ap.sets||null,bp.sets||null,ap.days,bp.days),reps:recordedDifference(ap.sets?ap.reps:null,bp.sets?bp.reps:null,ap.days,bp.days),volume:recordedDifference(ap.loadedSets?ap.volume:null,bp.loadedSets?bp.volume:null,ap.days,bp.days,ap.loadedSets===ap.sets&&bp.loadedSets===bp.sets&&ap.loadedSets>0&&bp.loadedSets>0)};
}
function totalPairs(a:TrainingData,b:TrainingData){
 const aDays=a.days.filter(d=>d.workouts>0||d.sets>0).length,bDays=b.days.filter(d=>d.workouts>0||d.sets>0).length;
 const aSeriesDays=a.days.filter(d=>d.sets>0).length,bSeriesDays=b.days.filter(d=>d.sets>0).length;
 return {workouts:recordedDifference(a.total.workouts,b.total.workouts,aDays,bDays,a.total.workouts>=2&&b.total.workouts>=2),sets:recordedDifference(a.total.sets||null,b.total.sets||null,aSeriesDays,bSeriesDays),reps:recordedDifference(a.total.sets?a.total.reps:null,b.total.sets?b.total.reps:null,aSeriesDays,bSeriesDays),volume:recordedDifference(a.total.loadedSets?a.total.load:null,b.total.loadedSets?b.total.load:null,aSeriesDays,bSeriesDays,a.total.loadedSets===a.total.sets&&b.total.loadedSets===b.total.sets&&a.total.loadedSets>0&&b.total.loadedSets>0)};
}
function PairedMeter({metric,label,unit="",coverage,icon,tone="blue"}:{metric:MetricPair;label:string;unit?:string;coverage?:string;icon?:React.ReactNode;tone?:"blue"|"amber"|"mint"|"violet"}){
 const reduced=useHealthReducedMotion();
 const max=Math.max(1,metric.a??0,metric.b??0);
 return <div className="ev-meter" data-tone={tone} aria-label={label}>
  <header>{icon}<span>{label}</span></header>
  <div className={"ev-metric-viz ev-viz-"+tone}>
   {(["a","b"] as const).map(k=>{
    const value=metric[k],fraction=value===null?0:Math.min(1,Math.max(0,value/max));
    return <div key={k} className={"ev-metric-mark ev-mark-"+k} data-missing={value===null}>
     <span>{k.toUpperCase()}</span>
     {tone==="amber"?<div className="ev-segment-track" aria-hidden="true"><motion.i initial={false} animate={{width:fraction*100+"%"}} transition={{duration:reduced?0:.4}}/></div>:
      tone==="mint"?<div className="ev-dot-track" aria-hidden="true">{value!==null&&<motion.i initial={false} animate={{left:fraction*100+"%"}} transition={{duration:reduced?0:.4}}/>}</div>:
      tone==="violet"?<div className="ev-column-track" aria-hidden="true"><motion.i initial={false} animate={{height:fraction*100+"%"}} transition={{duration:reduced?0:.4}}/></div>:null}
     <strong>{num(value,unit)}</strong>
    </div>;
   })}
  </div>
  <div className="ev-meter-footer"><span>Variação</span><b title={deltaLabel(metric.delta,unit)} aria-label={deltaLabel(metric.delta,unit)}>{metric.delta===null?"—":deltaLabel(metric.delta,unit)}</b>{coverage&&<span className="ev-coverage" title={coverage} tabIndex={0} aria-label={coverage}><Info size={13}/><span>{coverage}</span></span>}</div>
 </div>;
}
export default function EvolutionTraining(){
 const {storage,example}=useHealthData();
 const [mode,setMode]=useState<EvolutionPeriod>("week");
 const [end,setEnd]=useState(todayLocalISO);
 const [start,setStart]=useState(()=>evolutionPeriods("week",todayLocalISO(),"",todayLocalISO())?.b.start??todayLocalISO());
 const [selected,setSelected]=useState<Muscle>("Quadríceps"),[atlasPeriod,setAtlasPeriod]=useState<"a"|"b">("b");
 const [raw,setRaw]=useState<[string|null,string|null,string|null]>([null,null,null]);
 const reduced=useHealthReducedMotion();
 // Only use the context storage. In demonstration mode this is its in-memory store,
 // never real localStorage or IndexedDB.
 useEffect(()=>{
  let signature="";
  const refresh=()=>{if(document.hidden)return;try{const values=keys.map(k=>storage.getItem(k)) as [string|null,string|null,string|null];const next=JSON.stringify(values);if(next!==signature){signature=next;setRaw(values);}}catch{setRaw([null,null,null])}};
  refresh();const timer=window.setInterval(refresh,1800);
  for(const event of ["storage","focus","health-data-change","health-data-update","health-example-change"])window.addEventListener(event,refresh);
  return()=>{window.clearInterval(timer);for(const event of ["storage","focus","health-data-change","health-data-update","health-example-change"])window.removeEventListener(event,refresh)};
 },[storage]);
 const pair=evolutionPeriods(mode,end,start,todayLocalISO());
 const pairKey=pair?JSON.stringify(pair):"";
 const data=useMemo(()=>{
  if(!pairKey)return null;
  const ranges=JSON.parse(pairKey) as NonNullable<ReturnType<typeof evolutionPeriods>>;
  const manual=parseArray<ManualSession>(raw[0]),coach=parseArray<CoachEntry>(raw[1]),legacy=parseArray<LegacyWorkout>(raw[2]);
  return {a:aggregateTraining(manual,coach,legacy,ranges.a.start,ranges.a.end),b:aggregateTraining(manual,coach,legacy,ranges.b.start,ranges.b.end)};
 },[raw,pairKey]);
 const changePeriod=(value:EvolutionPeriod)=>{if(mode===value)return;playHealthFeedback("select");if(value==="custom"&&pair)setStart(pair.b.start);setMode(value);};
 const selectMuscle=(muscle:Muscle)=>{if(selected!==muscle)playHealthFeedback("select");setSelected(muscle);};
 const group=data?groupPair(data.a,data.b,selected):null,total=data?totalPairs(data.a,data.b):null;
 return <section className="ev-training" aria-label="Evolução dos registros de treino">
  <header className="ev-period-bar">
   <div className="ev-period-title"><div><h3>Mapa muscular</h3><p>{example?"Exemplo · séries registradas":"Séries registradas"}</p></div></div>
   <div className="ev-period-controls">
    <div role="group" aria-label="Duração da comparação" className="ev-segment">{([["week","1 semana"],["month","1 mês"],["custom","Personalizado"]] as const).map(([value,label])=><button type="button" key={value} aria-pressed={mode===value} onClick={()=>changePeriod(value)}>{label}</button>)}</div>
    <div className="ev-dates">{mode==="custom"&&<label><span>Início B</span><input aria-label="Início do período B" type="date" value={start} max={end||todayLocalISO()} onChange={e=>{setStart(e.target.value);playHealthFeedback("select")}}/></label>}<label><span>Fim B</span><input aria-label="Fim do período B" type="date" value={end} max={todayLocalISO()} onChange={e=>{setEnd(e.target.value);playHealthFeedback("select")}}/></label></div>
   </div>
  </header>
  {!pair||!data||!group||!total?<p role="status" className="ev-no-data">Selecione um intervalo válido, sem datas futuras.</p>:<>
   <div className="ev-anatomy">
    <div className="ev-atlas-wrap">
     <div className="ev-atlas-head"><span>Período no mapa</span><div role="group" aria-label="Período do atlas" className="ev-segment"><button type="button" aria-pressed={atlasPeriod==="a"} onClick={()=>{setAtlasPeriod("a");playHealthFeedback("select")}}>A</button><button type="button" aria-pressed={atlasPeriod==="b"} onClick={()=>{setAtlasPeriod("b");playHealthFeedback("select")}}>B</button></div></div>
     <div className="ev-atlas-stage"><div className="ev-atlas-grid" aria-hidden="true"/><div className="ev-atlas-axis" aria-hidden="true"/><MuscleAtlas stats={data[atlasPeriod].muscles} selected={selected} onSelect={selectMuscle}/></div>
     <div className="ev-atlas-caption"><span><i/>Sem série registrada</span><span><i/>Grupo com séries registradas</span></div>
    </div>
    <motion.aside className="ev-muscle-data" key={selected} initial={reduced?false:{opacity:.65,y:5}} animate={{opacity:1,y:0}} transition={{duration:.2}}>
     <div className="ev-muscle-title"><span><Activity size={15}/> GRUPO SELECIONADO</span><h3>{selected}</h3><p>A · {data.a.muscles[selected].days} dias &nbsp; / &nbsp; B · {data.b.muscles[selected].days} dias</p></div>
     <PairedMeter metric={group.sets} label="Séries concluídas" tone="amber" icon={<Layers3 size={15}/>}/>
     <PairedMeter metric={group.reps} label="Repetições registradas" tone="mint" icon={<Repeat2 size={15}/>}/>
     <PairedMeter metric={group.volume} label="Volume registrado" tone="violet" unit=" kg" icon={<Dumbbell size={15}/>} coverage={`Carga informada: A ${data.a.muscles[selected].loadedSets}/${data.a.muscles[selected].sets} séries · B ${data.b.muscles[selected].loadedSets}/${data.b.muscles[selected].sets}`}/>
     <div className="ev-muscle-selector" role="group" aria-label="Grupo muscular selecionado">{MUSCLES.map(m=><button type="button" key={m} aria-pressed={m===selected} onClick={()=>selectMuscle(m)}>{m}</button>)}</div>
    </motion.aside>
   </div>
   <div className="ev-comparison-dates">
    <div className="ev-period-card ev-a"><span className="ev-period-index">A</span><div><small>Período anterior</small><strong>{dateRange(pair.a)}</strong><span>{data.a.total.workouts} treinos · {pair.a.days} {pair.a.days===1?"dia":"dias"} no período</span></div></div>
    <span className="ev-date-arrow" aria-hidden="true"><ArrowLeftRight size={17}/></span>
    <div className="ev-period-card ev-b"><span className="ev-period-index">B</span><div><small>Período escolhido</small><strong>{dateRange(pair.b)}</strong><span>{data.b.total.workouts} treinos · {pair.b.days} {pair.b.days===1?"dia":"dias"} no período</span></div></div>
   </div>
   <div className="ev-total-ledger">
    <div className="ev-total-heading"><h3>Resumo do treino</h3><span>A / B · {pair.b.days} {pair.b.days===1?"dia":"dias"} cada</span></div>
    <div className="ev-overall-grid">
     <PairedMeter metric={total.workouts} label="Treinos registrados" icon={<Dumbbell size={15}/>} coverage={`A ${data.a.days.filter(d=>d.workouts>0).length} dias com treino · B ${data.b.days.filter(d=>d.workouts>0).length}`}/>
     <PairedMeter metric={total.sets} label="Séries concluídas" tone="amber" icon={<Layers3 size={15}/>}/>
     <PairedMeter metric={total.reps} label="Repetições registradas" tone="mint" icon={<Repeat2 size={15}/>}/>
     <PairedMeter metric={total.volume} label="Volume registrado" tone="violet" unit={units.volume} icon={<Scale size={15}/>} coverage={`Carga informada: A ${data.a.total.loadedSets}/${data.a.total.sets} séries · B ${data.b.total.loadedSets}/${data.b.total.sets}`}/>
    </div>
   </div>
   <p className="ev-source-note"><Info size={14}/> A/B compara os registros, não crescimento muscular. Variação exige dados suficientes; volume = carga × repetições.</p>
  </>}
 </section>;
}
