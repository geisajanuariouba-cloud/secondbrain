"use client";
import {useMemo,useState} from "react";
import {motion} from "framer-motion";
import {Activity,Calendar,Check,ChevronRight,Clock,Dumbbell,Layers,Target,TrendingUp} from "lucide-react";
import {compareTrainingProtocols,MIN_PROTOCOL_DAYS,type ProtocolGroup,type ProtocolSource} from "@/lib/health-training-agent";
import type {TrainingSession} from "@/lib/health-training";
import type {CoachSession} from "./pose-coach-model";
import {useHealthReducedMotion} from "@/lib/use-health-motion";
import {playHealthFeedback} from "@/lib/health-feedback";
import styles from "./training-analytics.module.css";

const nf=new Intl.NumberFormat("pt-BR",{maximumFractionDigits:1});
const short=(date:string)=>new Date(date+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"});
const label=(g:ProtocolGroup)=>`${g.returning?"Retomada · ":""}${g.targetSets} × ${g.targetReps}${g.rest===null?" · pausa não registrada":` · ${g.rest}s de pausa`}`;
export function TrainingAnalytics({manual,coach,today}:{manual:TrainingSession[];coach:CoachSession[];today:string}){
 const reduced=useHealthReducedMotion();
 const groups=useMemo(()=>compareTrainingProtocols(manual,coach,today),[manual,coach,today]);
 const names=Array.from(new Set(groups.map(g=>g.exercise)));
 const [exercise,setExercise]=useState(""),[source,setSource]=useState<ProtocolSource>("manual"),[selectedIds,setSelectedIds]=useState<string[]>([]);
 const currentName=names.includes(exercise)?exercise:names[0]??"";
 const matches=groups.filter(g=>g.exercise===currentName),sources=Array.from(new Set(matches.map(g=>g.source)));
 const currentSource=sources.includes(source)?source:sources[0]??"manual";
 const available=matches.filter(g=>g.source===currentSource);
 const chosen=available.filter(g=>selectedIds.includes(g.id));const visible=(chosen.length?chosen:available.slice(0,2)).slice(0,2);
 const chartMax=Math.max(1,...visible.flatMap(g=>g.days.map(d=>d.avgReps)));
 function toggle(g:ProtocolGroup){playHealthFeedback("select");setSelectedIds(prev=>{const current=(chosen.length?prev:visible.map(x=>x.id));return current.includes(g.id)?current.filter(id=>id!==g.id):[...current.slice(-1),g.id]})}
 const comparable=visible.length===2&&visible.every(g=>g.sampleReady);
 return <section className={styles.analytics} aria-label="Comparar protocolos">
  <div className={styles.analysisIntro}><div><span><Activity size={15}/> SEUS REGISTROS</span><h3>Compare o desempenho.</h3><p>Mesmo exercício e mesma fonte de registro. Compare o que foi realizado, não crescimento muscular.</p></div><div className={styles.sampleToken}><Calendar size={19}/><strong>{MIN_PROTOCOL_DAYS}+</strong><small>dias por protocolo</small></div></div>
  {!names.length?<div className={styles.empty}><span><TrendingUp size={34}/></span><h4>A comparação começa com as séries registradas.</h4><p>Registre exercícios, repetições e as metas realizadas. O painel utiliza somente seus registros, sem inventar resultados.</p></div>:<>
    <div className={styles.controls}><label>Exercício<select value={currentName} onChange={e=>{setExercise(e.target.value);setSelectedIds([]);playHealthFeedback("select")}}>{names.map(n=><option key={n}>{n}</option>)}</select></label><div className={styles.source} role="group" aria-label="Fonte de registro">{(["manual","camera"] as const).map(s=><button type="button" disabled={!sources.includes(s)} key={s} aria-pressed={currentSource===s} onClick={()=>{setSource(s);setSelectedIds([]);playHealthFeedback("select")}}>{s==="manual"?"Manual":"Personal IA"}</button>)}</div></div>
    <div className={styles.protocolRail}>{available.map((g,i)=><button key={g.id} type="button" aria-pressed={visible.some(v=>v.id===g.id)} onClick={()=>toggle(g)}><span className={styles.protocolIndex}>{String(i+1).padStart(2,"0")}</span><div><strong>{label(g)}</strong><small>{g.dayCount} dias registrados</small></div><span className={styles.protocolState}>{visible.some(v=>v.id===g.id)?<Check size={15}/>:<ChevronRight size={15}/>}</span></button>)}</div>
    <div className={styles.graphPanel}><div className={styles.graphHeading}><div><span>HISTÓRICO OBSERVADO</span><h4>Repetições por série</h4></div><span className={styles.sampleFlag} data-ready={comparable}>{comparable?"Amostra mínima atingida":"Dados insuficientes para comparar"}</span></div>
     <div className={styles.protocolChart}>{visible.map((g,i)=><div key={g.id} className={styles.chartGroup} data-index={i}><div className={styles.chartLabel}><strong>{label(g)}</strong><span>{g.dayCount} dias distintos</span></div><div className={styles.bars}>{g.days.slice(-16).map(d=><div key={d.date} title={`${short(d.date)}: ${nf.format(d.avgReps)} reps por série registrada`}><span className={styles.barTrack}><motion.i initial={reduced?false:{height:0}} animate={{height:`${d.avgReps/chartMax*100}%`}} transition={{duration:.4}}/><b>{nf.format(d.avgReps)}</b></span><small>{short(d.date).split(" ")[0]}</small></div>)}</div></div>)}</div>
     <div className={styles.graphFoot}><span>Escala comum: 0 a {nf.format(chartMax)} reps/série</span><span>Últimos {Math.min(16,Math.max(...visible.map(g=>g.dayCount),0))} dias por protocolo · valores reais</span></div>
    </div>
    {comparable?<div className={styles.results}><div className={styles.resultHeader}><span>MEDIANAS E CONCLUSÃO OBSERVADAS</span><p>Compara somente dias registrados. Não é possível atribuir diferenças ao protocolo: carga, descanso real, condições e execução podem variar.</p></div>{visible.map((g,i)=><div key={g.id} className={styles.resultRow} data-index={i}><span>{label(g)}</span><div><Activity size={17}/><strong>{nf.format(g.medianReps)}</strong><small>reps/série</small></div><div><Target size={17}/><strong>{g.completionPercent}%</strong><small>séries concluídas</small></div><div><Dumbbell size={17}/><strong>{g.medianVolume===null?"—":nf.format(g.medianVolume)+" kg"}</strong><small>{g.medianVolume===null?"carga incompleta":"volume/dia"}</small></div></div>)}</div>:<div className={styles.sampleNotice}><Layers size={21}/><p>Selecione dois protocolos com pelo menos {MIN_PROTOCOL_DAYS} dias distintos registrados em cada um. Até lá, veja os pontos observados sem conclusões.</p></div>}
    <p className={styles.disclaimer}>Personal IA não registra carga automaticamente; uma carga desconhecida permanece em branco. As séries parciais registradas entram nas repetições observadas, mas não contam como concluídas. Repetições ou volume não indicam, por si só, ganho muscular.</p>
  </>}
 </section>
}
