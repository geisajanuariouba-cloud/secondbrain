"use client";
import { useEffect,useMemo,useState } from "react";
import {AnimatePresence,motion} from "framer-motion";
import {Activity,ArrowRight,Check,CircleDot,Clock,CloudMoon,HeartPulse,Minus,Plus,ShieldCheck,Sparkles,Target,Wind,X} from "lucide-react";
import {useHealthData} from "@/lib/health-example";
import {useHealthReducedMotion} from "@/lib/use-health-motion";
import {playHealthFeedback} from "@/lib/health-feedback";
import {CATALOG,type TrainingSession,type WorkoutPlan} from "@/lib/health-training";
import {buildTrainingSuggestion,validateTrainingProposal,TODAY_TRAINING_KEY,RETURN_CATEGORY,type TrainingProposal,type TrainingMode,type Readiness} from "@/lib/health-training-agent";
import {CHECKIN_KEY,parseArray,type CheckIn,type LegacyWorkout} from "@/lib/health-overview";
import type {CoachSession} from "./pose-coach-model";
import styles from "./training-agent.module.css";

const readinessOptions:{value:Readiness;label:string;icon:React.ReactNode;tone:string}[]=[
 {value:"ready",label:"Disposta",icon:<Activity size={19}/>,tone:"ready"},
 {value:"tired",label:"Cansada",icon:<Wind size={19}/>,tone:"tired"},
 {value:"pain",label:"Com dor",icon:<HeartPulse size={19}/>,tone:"pain"},
 {value:"rest",label:"Quero descansar",icon:<CloudMoon size={19}/>,tone:"rest"},
];
function ProposalEditor({proposal,plans,today,onConfirm,onCancel}:{proposal:TrainingProposal;plans:WorkoutPlan[];today:string;onConfirm:(p:TrainingProposal)=>boolean;onCancel:()=>void}){
 const [draft,setDraft]=useState<TrainingProposal>(proposal),[error,setError]=useState("");
 const {storage}=useHealthData();
 const reduced=useHealthReducedMotion();
 const base=proposal.category===RETURN_CATEGORY?{exercises:proposal.exercises}:plans.find(p=>p.id===proposal.category);
 const included=(name:string)=>draft.exercises.some(e=>e.name===name);
 function toggle(name:string){
  const item=base?.exercises.find(e=>e.name===name);if(!item)return;playHealthFeedback("select");
  setDraft(d=>({...d,exercises:included(name)?d.exercises.filter(e=>e.name!==name):[...d.exercises,{...item,sets:d.mode==="quick"?Math.min(2,item.sets):item.sets}].sort((a,b)=>(base?.exercises.findIndex(e=>e.name===a.name)??0)-(base?.exercises.findIndex(e=>e.name===b.name)??0))}))
 }
 function adjust(name:string,key:"sets"|"reps"|"rest",raw:string){
  const item=base?.exercises.find(e=>e.name===name),n=Number(raw);if(!item||!Number.isInteger(n))return;
  const floor=key==="rest"?item.rest:1,ceil=key==="rest"?600:item[key];if(n<floor||n>ceil)return;
  setDraft(d=>({...d,exercises:d.exercises.map(e=>e.name===name?{...e,[key]:n}:e)}));
 }
 function confirm(){
  if(!validateTrainingProposal(draft,plans,today)){setError("Revise a ficha: selecione pelo menos um exercício e não aumente as metas.");return;}
  // Explicitly confirmed per-day proposal only; no check-in or medical state written.
  try{storage.setItem(TODAY_TRAINING_KEY,JSON.stringify(draft));if(storage.getItem(TODAY_TRAINING_KEY)!==JSON.stringify(draft))throw new Error();if(!onConfirm(draft))throw new Error();playHealthFeedback("success");}catch{setError("Não consegui confirmar a proposta. Revise e tente novamente.");}
 }
 return <motion.div className={styles.proposalEditor} initial={reduced?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} aria-label="Revisar proposta de treino">
   <div className={styles.editorHead}><div><span>PROPOSTA DO DIA · NÃO INICIADA</span><h4>{draft.label}</h4></div><button type="button" aria-label="Cancelar revisão" onClick={onCancel}><X size={18}/></button></div>
   <div className={styles.editorList}>{base?.exercises.map((item,i)=>{const selected=draft.exercises.find(e=>e.name===item.name);return <div key={item.name} className={styles.editorExercise} data-selected={!!selected}><button type="button" aria-label={`${selected?"Retirar":"Incluir"} ${item.name} da proposta`} aria-pressed={!!selected} onClick={()=>toggle(item.name)}><span className={styles.choiceCheck}>{selected?<Check size={16}/>:<Plus size={16}/>}</span><span><b>{item.name}</b><small>{selected?"Na proposta":"Opcional"}</small></span><i>{String(i+1).padStart(2,"0")}</i></button>{selected&&<div className={styles.editorTargets}>{(["sets","reps","rest"] as const).map(key=><label key={key}>{key==="sets"?"Séries":key==="reps"?"Reps":"Pausa (s)"}<input aria-label={`${item.name}: ${key==="sets"?"séries":key==="reps"?"repetições":"descanso"}`} type="number" min={key==="rest"?item.rest:1} max={key==="rest"?600:item[key]} value={selected[key]} onChange={e=>adjust(item.name,key,e.target.value)}/></label>)}</div>}</div>})}</div>
   <p className={styles.safety}>A ficha original permanece intacta. Você pode retirar exercícios, reduzir séries/reps ou ampliar o intervalo. Não prescrevemos carga.</p>
   {error&&<p role="alert" className={styles.error}>{error}</p>}
   <div className={styles.editorActions}><button type="button" onClick={onCancel}>Voltar</button><button type="button" className={styles.action} disabled={!draft.exercises.length} onClick={confirm}><Check size={17}/> Confirmar treino de hoje</button></div>
 </motion.div>
}
export function TrainingAgent({today,plans,sessions,coachSessions,legacy,preferred,confirmed,onConfirm,onRestAdvice,initialMode="quick",initialReadiness="unknown"}:{today:string;plans:WorkoutPlan[];sessions:TrainingSession[];coachSessions:CoachSession[];legacy:LegacyWorkout[];preferred:string;confirmed:TrainingProposal|null;onConfirm:(proposal:TrainingProposal)=>boolean;onRestAdvice?:(rest:boolean)=>void;initialMode?:TrainingMode;initialReadiness?:Readiness}){
 const {storage,example}=useHealthData();
 const [readiness,setReadiness]=useState<Readiness>(initialReadiness),[mode,setMode]=useState<TrainingMode>(initialMode),[edit,setEdit]=useState(false),[tick,setTick]=useState(0),[mounted,setMounted]=useState(false),[scenario,setScenario]=useState("current");
 const reduced=useHealthReducedMotion();
 useEffect(()=>{setMounted(true);const update=()=>setTick(x=>x+1);window.addEventListener("health-data-update",update);window.addEventListener("health-example-change",update);window.addEventListener("storage",update);return()=>{window.removeEventListener("health-data-update",update);window.removeEventListener("health-example-change",update);window.removeEventListener("storage",update)}},[]);
 const prior=useMemo(()=>mounted?parseArray<{role?:string;content?:string;time?:string}>(storage.getItem("consultas-Personal")).filter(x=>typeof x?.content==="string"):[],[storage,tick,mounted]);
 const checkin=useMemo(()=>mounted?parseArray<CheckIn>(storage.getItem(CHECKIN_KEY)).find(x=>x?.date===today):undefined,[storage,today,tick,mounted]);
 const suggestion=useMemo(()=>{
  const demoGap=example&&scenario!=="current"?(scenario==="return"?7:2):0;
  const cutoff=new Date(Date.parse(today+"T00:00:00Z")-demoGap*86400000).toISOString().slice(0,10);
  return buildTrainingSuggestion({today,plans,catalog:CATALOG,manual:sessions.filter(x=>!demoGap||x.date<=cutoff),coach:coachSessions.filter(x=>!demoGap||x.date<=cutoff),legacy:legacy.filter(x=>!demoGap||x.date<=cutoff),checkin,readiness,mode,preferred});
 },[today,plans,sessions,coachSessions,legacy,checkin,readiness,mode,preferred,example,scenario]);
 useEffect(()=>{onRestAdvice?.(suggestion.kind==="rest")},[suggestion.kind,onRestAdvice]);
 return <section className={styles.agent} aria-label="Assistente de treino" data-kind={suggestion.kind}>
   <div className={styles.agentHeader}><div className={styles.agentMark} aria-hidden="true"><i/><b/><Sparkles size={23}/></div><div><span>ASSISTENTE DE TREINO</span><strong>Decisões com contexto</strong></div><span className={styles.localBadge}><ShieldCheck size={13}/>{example?"Exemplo":"Local"}</span></div>
   {confirmed&&readiness==="unknown"?<div className={styles.confirmedBanner}><Check size={17}/><span>Proposta de hoje confirmada: <b>{confirmed.label}</b></span></div>:null}
   {example&&<label className={styles.scenario}>Cenário de exemplo<select value={scenario} onChange={e=>{setScenario(e.target.value);setReadiness("unknown");setEdit(false)}}><option value="current">Treino já registrado hoje</option><option value="available">Simular dia disponível</option><option value="return">Simular retomada após pausa</option></select><small>Somente histórico fictício; nada muda fora do exemplo.</small></label>}
   <div className={styles.readinessLabel}><span>Como se sente agora?</span>{checkin?.energy!==undefined&&<small>Check-in: energia {checkin.energy}/5</small>}</div>
   <div className={styles.readiness}>{readinessOptions.map(o=><button type="button" key={o.value} data-tone={o.tone} aria-pressed={readiness===o.value} onClick={()=>{playHealthFeedback("select");setReadiness(o.value);setEdit(false)}}>{o.icon}<span>{o.label}</span></button>)}</div>
   <AnimatePresence mode="wait"><motion.div className={styles.recommendation} key={suggestion.kind+suggestion.title+mode} initial={reduced?false:{opacity:0,y:5}} animate={{opacity:1,y:0}} exit={reduced?undefined:{opacity:0,y:-3}} transition={{duration:.22}}>
    <div className={styles.contextInstrument}><div><Clock size={15}/><span>Último registro</span><strong>{suggestion.daysSince===undefined?"—":suggestion.daysSince===0?"Hoje":suggestion.daysSince===1?"Ontem":`${suggestion.daysSince}d`}</strong></div><div><Target size={15}/><span>Grupos recentes</span><strong>{suggestion.recentGroups.length||"—"}</strong></div></div>
    <strong className={styles.suggestionTitle}>{suggestion.title}</strong><p>{suggestion.message}</p>
    {suggestion.recentGroups.length>0&&<div className={styles.recentMuscles} aria-label="Grupos registrados recentemente">{suggestion.recentGroups.slice(0,6).map(g=><span key={g}>{g}</span>)}{suggestion.recentGroups.length>6&&<span>+{suggestion.recentGroups.length-6}</span>}</div>}
    {suggestion.proposal&&<><div className={styles.modeToggle} role="group" aria-label="Versão da proposta"><button type="button" aria-pressed={mode==="quick"} onClick={()=>{playHealthFeedback("select");setMode("quick");setEdit(false)}}>Rápida</button><button type="button" aria-pressed={mode==="complete"} onClick={()=>{playHealthFeedback("select");setMode("complete");setEdit(false)}}>Completa</button></div>
      <div className={styles.preview}><div><span>{suggestion.proposal.label}</span><strong>{suggestion.proposal.exercises.length}<small> exercícios</small></strong></div><div className={styles.previewSet}><span>séries da proposta</span><strong>{suggestion.proposal.exercises.reduce((n,e)=>n+e.sets,0)}</strong></div></div>
      {!edit&&<button type="button" className={styles.action} onClick={()=>{playHealthFeedback("open");setEdit(true)}}>Revisar proposta <ArrowRight size={17}/></button>}
    </>}
    <details className={styles.explanation}><summary>Por que esta sugestão?</summary><ul>{suggestion.reasons.map(r=><li key={r}>{r}</li>)}</ul><small>É uma leitura de registros, não um diagnóstico de fadiga ou recuperação. Você decide se deseja treinar.</small></details>
   </motion.div></AnimatePresence>
   {prior.length>0&&<details className={styles.explanation}><summary>Conversas anteriores ({prior.length})</summary><div className={styles.priorMessages}>{prior.map((m,i)=><p key={i}><b>{m.role==="user"?"Você":"Personal"} {m.time??""}</b><br/>{m.content}</p>)}</div></details>}
   {edit&&suggestion.proposal&&<ProposalEditor key={JSON.stringify(suggestion.proposal)} proposal={suggestion.proposal} plans={plans} today={today} onConfirm={p=>{const result=onConfirm(p);if(result)setEdit(false);return result}} onCancel={()=>setEdit(false)}/>}
 </section>
}
