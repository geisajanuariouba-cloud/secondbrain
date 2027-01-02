"use client";
import { useEffect,useRef,useState } from "react";
import { useHealthReducedMotion } from "@/lib/use-health-motion";
import type { ExerciseCatalogItem } from "@/lib/health-training";
import { Film, ExternalLink } from "lucide-react";
import styles from "./training-studio.module.css";

const sourceRoot = "https://github.com/namnq/workout-free-videos/tree/v2.2.0";
const open = (kind:string) => ({title:"Workout Free Videos (demonstração sintética)",url:sourceRoot+"/media/video/"+kind+".mp4",license:"CC0 1.0",licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/"});
const sports = (kind:string) => ({title:"SportsReflector Research (animação 3D)",url:"https://sportsreflector.com/animations/"+kind,license:"CC BY 4.0",licenseUrl:"https://creativecommons.org/licenses/by/4.0/"});
const wger = (id:number) => ({title:"Goulart / wger (vídeo filmado)",url:"https://wger.de/en/exercise/"+id+"/view/",license:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/"});
export const EXERCISE_MEDIA = {
 squat:sports("bw-squat"),
 extension:open("leg-extension"),
 hinge:open("dumbbell-stiff-leg-deadlift"),
 pull:open("lat-pull-down"),
 curl:wger(92),
 press:open("seated-dumbbell-press"),
 pushdown:wger(1900),
 raise:open("lying-floor-leg-raise"),
 pushup:{title:"Open Exercise Illustrations (duas posições)",url:"https://github.com/hitmanrepo/open-exercise-illustrations",license:"CC0 1.0",licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/"},
 jack:{title:"Taco Fleur / Wikimedia Commons (vídeo filmado)",url:"https://commons.wikimedia.org/wiki/File:Jumping_jacks_and_burpees.webm",license:"CC BY-SA 4.0",licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/"},
 row:wger(81),
 bridge:open("bodyweight-glute-bridge"),
 lunge:sports("bw-lunge"),
} as const;
export function ExerciseMediaCredit({exercise}:{exercise:ExerciseCatalogItem}) {
 const source=EXERCISE_MEDIA[exercise.motion as keyof typeof EXERCISE_MEDIA];
 if(!source)return null;
 return <div className={styles.mediaCredit}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a><span aria-hidden="true"> · </span><a href={source.licenseUrl} target="_blank" rel="noreferrer">{source.license}</a>{exercise.motion==="pushup"?<> · <a href="https://www.youtube.com/watch?v=cLTUXDu5uEQ" target="_blank" rel="noreferrer">Ver demonstração filmada (StrengthLog) <ExternalLink size={12}/></a></>:<> · Sem áudio; resolução adaptada{["jack","row","curl"].includes(exercise.motion)?" e trecho selecionado":""}</>}</div>;
}

export function TrainingIllustration({exercise,play=true,small=false}:{exercise:ExerciseCatalogItem;play?:boolean;small?:boolean}){
 const reduced=useHealthReducedMotion(),ref=useRef<HTMLVideoElement>(null),[failed,setFailed]=useState(false),[inView,setInView]=useState(false);
 const key=exercise.motion,source=EXERCISE_MEDIA[key as keyof typeof EXERCISE_MEDIA],poster="/health/exercises/"+key+".webp";
 useEffect(()=>{setFailed(false)},[key]);
 useEffect(()=>{const video=ref.current;if(!video||typeof IntersectionObserver==="undefined"){setInView(true);return;}const observer=new IntersectionObserver(entries=>setInView(entries.some(e=>e.isIntersecting)),{threshold:.12});observer.observe(video);return()=>observer.disconnect()},[key,failed]);
 useEffect(()=>{const video=ref.current;if(!video)return;if(play&&!reduced&&inView&&!document.hidden){void video.play().catch(()=>{/* Browser may require a tap; native controls remain available. */})}else video.pause()},[play,reduced,key,failed,inView]);
 if(!source)return <div className={styles.mediaFallback}><Film size={30}/><span>Demonstração indisponível</span></div>;
 if(small)return <img src={poster} loading="lazy" alt="" className={styles.videoThumb} onError={e=>{e.currentTarget.style.visibility="hidden"}}/>;
 if(key==="pushup")return <div className={styles.kneeSequence} role="img" aria-label="Flexão com joelhos: posição inicial e final"><figure><img src={poster} alt="Joelhos e mãos apoiados, braços estendidos"/><figcaption>Posição inicial</figcaption></figure><figure><img src="/health/exercises/pushup-end.webp" alt="Cotovelos flexionados, tronco alinhado"/><figcaption>Posição final</figcaption></figure><small>Sequência ilustrada</small></div>;
 if(failed)return <div className={styles.mediaFallback}><img src={poster} alt={exercise.name}/><span>Vídeo indisponível. Consulte a fonte abaixo.</span></div>;
 return <video key={key} ref={ref} src={"/health/exercises/"+key+".mp4"} poster={poster} aria-label={"Demonstração em vídeo de "+exercise.name} className={styles.exerciseVideo} muted loop playsInline preload={inView?"metadata":"none"} onError={()=>setFailed(true)} controls={!play||reduced}/>;
}
