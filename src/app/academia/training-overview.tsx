"use client";
import {useMemo,useState} from "react";
import {Activity,ArrowRight,CalendarDays,Clock,Dumbbell,Layers,Plus,Sparkles,Target,ChevronRight,Check} from "lucide-react";
import {motion} from "framer-motion";
import {CATALOG,type TrainingSession,type WorkoutPlan} from "@/lib/health-training";
import type {CoachSession} from "./pose-coach-model";
import type {LegacyWorkout} from "@/lib/health-overview";
import type {TrainingProposal,TrainingMode} from "@/lib/health-training-agent";
import {useHealthReducedMotion} from "@/lib/use-health-motion";
import {playHealthFeedback} from "@/lib/health-feedback";
import styles from "./training-overview.module.css";
import {summarizeWorkoutOverview} from "@/lib/health-training-overview";
const dayLabel=(d:string)=>new Date(d+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short"}).replace(".","");
const dayNumber=(d:string)=>d.slice(8);
const photos:Record<string,string>={A:"squat",B:"curl",C:"press",D:"raise",E:"jack",Livre:"pushup",Retomada:"squat"};
export const exercisePhoto=(motion:string)=>"/health/exercises/"+(["squat","curl","press","raise","jack","pushup"].includes(motion)?"editorial-":"")+motion+".webp";
export const trainingPhoto=(id:string)=>"/health/exercises/editorial-"+(photos[id]??"squat")+".webp";
export function TrainingOverview({today,plans,confirmed,sessions,coach,legacy,onSelect,onPersonal}:{today:string;plans:WorkoutPlan[];confirmed:TrainingProposal|null;sessions:TrainingSession[];coach:CoachSession[];legacy:LegacyWorkout[];onSelect:(id:string)=>void;onPersonal:(mode?:TrainingMode)=>void}){
 const [range,setRange]=useState<7|30>(7);
 const reduced=useHealthReducedMotion();
 const stats=useMemo(()=>summarizeWorkoutOverview(today,range,sessions,coach,legacy,CATALOG),[today,range,sessions,coach,legacy]);
 const max=Math.max(1,...stats.days.map(d=>d.sets));
 return <section className={styles.overview} aria-label="Visão geral de treinos">
  <header className={styles.title}><div><span className={styles.periodContext}>Atividade nos últimos {range} dias</span></div><div role="group" aria-label="Período dos treinos" className={styles.range}>{([7,30] as const).map(r=><button key={r} aria-pressed={r===range} onClick={()=>{setRange(r);playHealthFeedback("select")}}>{r} dias</button>)}</div></header>
  <div className={styles.statsLayout}><div className={styles.bigChart}><div className={styles.chartHead}><div><span>DIAS COM TREINO</span><strong>{stats.activeDays}<small> de {range}</small></strong></div><span className={styles.chartBadge}><CalendarDays size={18}/></span></div><div className={styles.chart} aria-label="Séries concluídas por dia">{stats.days.map((d,i)=><div key={d.date} title={d.date+" · "+d.sets+" séries concluídas"}><span className={styles.chartTrack}><motion.i initial={reduced?false:{height:0}} animate={{height:d.sets?Math.max(3,d.sets/max*100)+"%":"0%"}} transition={{duration:.45,delay:reduced?0:i*.012}}/><b data-logged={d.logged}/></span>{(range===7||i%5===0||i===range-1)&&<small>{range===7?dayLabel(d.date):dayNumber(d.date)}</small>}</div>)}</div><div className={styles.chartLegend}><span><i/> Séries concluídas</span><span><b/> Dia com atividade registrada</span></div></div>
   <div className={styles.durationRing}><div style={{"--turn":stats.activeDays/range*360+"deg"} as React.CSSProperties}><span><Clock size={25}/><small>Tempo manual medido</small><strong>{stats.minutes?Math.floor(stats.minutes/60)+"h "+String(stats.minutes%60).padStart(2,"0")+"m":"—"}</strong><small>em {range} dias</small></span></div><small>Anel: dias com atividade no período</small></div>
   <div className={styles.miniStats}>{[{name:"Séries concluídas",value:stats.sets,icon:<Layers/>},{name:"Repetições registradas",value:stats.reps,icon:<Activity/>}].map(x=><div key={x.name}><span>{x.icon}</span><strong>{x.value}</strong><small>{x.name}</small></div>)}</div>
   <div className={styles.groups}><h3>Séries por grupo muscular</h3>{stats.groups.length>0&&<div className={styles.groupSegments} aria-label="Distribuição de incidências por grupo">{stats.groups.map(([group,count],i)=><span key={group} style={{flex:count,background:["#e9a24f","#359aa9","#8b9ee8","#d2678b","#5386ce","#68c9a5"][i%6]}} title={group+": "+count}/>)}</div>}<div className={styles.groupBars}>{stats.groups.length?stats.groups.slice(0,6).map(([name,count],i)=><div key={name}><span><b className={styles.groupDot} style={{background:["#e9a24f","#359aa9","#8b9ee8","#d2678b","#5386ce","#68c9a5"][i%6]}}/>{name}</span><b>{count}</b><i><motion.em initial={reduced?false:{width:0}} animate={{width:count/Math.max(...stats.groups.map(g=>g[1]))*100+"%"}}/></i></div>):<p>Registre uma série para visualizar os grupos trabalhados.</p>}</div><small>Séries por grupo; um exercício pode envolver mais de um.</small></div>
  </div>
  <div className={styles.planTitle}><h3>Escolha seu treino</h3><button onClick={()=>onPersonal()}><Sparkles size={17}/> Personalizar <Plus size={17}/></button></div>
  {confirmed&&<button className={styles.confirmed} onClick={()=>onSelect(confirmed.category)}><Check size={21}/><div><span>PROPOSTA CONFIRMADA</span><strong>{confirmed.label}</strong></div><span>{confirmed.exercises.length} exercícios</span><ArrowRight size={19}/></button>}
  <div className={styles.plans}>{plans.map(p=><button key={p.id} aria-label={"Ver ficha "+p.label} className={styles.plan} onClick={()=>{playHealthFeedback("open");onSelect(p.id)}} style={{"--photo":`url(${trainingPhoto(p.id)})`} as React.CSSProperties}><span className={styles.letter} data-plan={p.id}><Dumbbell size={14}/>{p.label}</span><div><h4>{p.label}</h4><span>{p.exercises.length} exercícios · {p.exercises.reduce((n,e)=>n+e.sets,0)} séries</span></div><ChevronRight size={20}/></button>)}</div>
  <div className={styles.personalRow}><button className={styles.personal} onClick={()=>onPersonal()}><span><Sparkles size={28}/></span><div><strong>Novo treino personalizado</strong><small>Converse com o Personal e revise os exercícios antes de confirmar.</small></div><ArrowRight size={22}/></button><div className={styles.talkPersonal}><img src="/health/exercises/editorial-personal.webp" alt="Avatar ilustrativo do personal"/><div><strong>Conversar com o Personal</strong><small>Escolha uma proposta para revisar.</small><div><button onClick={()=>onPersonal("complete")}>Treino completo <ChevronRight size={15}/></button><button onClick={()=>onPersonal("quick")}>Treino rápido <ChevronRight size={15}/></button></div></div></div></div>
 </section>
}
