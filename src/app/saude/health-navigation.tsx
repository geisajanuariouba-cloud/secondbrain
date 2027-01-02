"use client";
import {useEffect,useState,useRef} from "react";
import {motion} from "framer-motion";
import {Activity,CalendarDays,Camera,Droplets,Dumbbell,Moon,Stethoscope,Utensils,Volume2,VolumeX,ChevronDown} from "lucide-react";
import {healthFeedbackMuted,setHealthFeedbackMuted,playHealthFeedback} from "@/lib/health-feedback";
import {useHealthReducedMotion} from "@/lib/use-health-motion";
const links=[
 {id:"visao-saude",label:"Visão geral",Icon:Activity},
 {id:"academia",label:"Treinos",Icon:Dumbbell},
 {id:"evolucao",label:"Evolução",Icon:Camera},
 {id:"alimentacao",label:"Alimentação",Icon:Utensils},
 {id:"agua",label:"Água",Icon:Droplets},
 {id:"bem-estar",label:"Bem-estar",Icon:Moon},
 {id:"agenda-saude",label:"Agenda",Icon:CalendarDays},
 {id:"consultas-saude",label:"Assistentes",Icon:Stethoscope},
 {id:"health-legacy",label:"Medidas",Icon:Activity},
];
export default function HealthNavigation(){
 const [current,setCurrent]=useState("visao-saude"),[muted,setMuted]=useState(false);
 const nav=useRef<HTMLElement>(null),reduced=useHealthReducedMotion();
 const apply=(id:string,scroll=false)=>{
  const next=links.some(l=>l.id===id)?id:"visao-saude";setCurrent(next);
  const sector=nav.current?.closest(".health-sector") as HTMLElement|null;
  if(sector){sector.dataset.healthView=next;if(next==="health-legacy"){const details=sector.querySelector<HTMLDetailsElement>("#health-legacy");if(details)details.open=true;}if(scroll){requestAnimationFrame(()=>{sector.scrollIntoView({block:"start",behavior:"instant"});});}}
 };
 useEffect(()=>{
  const update=()=>apply(window.location.hash.slice(1),true);
  apply(window.location.hash.slice(1));
  const sound=()=>setMuted(healthFeedbackMuted());sound();
  window.addEventListener("hashchange",update);window.addEventListener("popstate",update);window.addEventListener("health-feedback-change",sound);
  return()=>{window.removeEventListener("hashchange",update);window.removeEventListener("popstate",update);window.removeEventListener("health-feedback-change",sound);const sector=nav.current?.closest(".health-sector") as HTMLElement|null;if(sector)delete sector.dataset.healthView;};
 },[]);
 function select(id:string){if(id!==current){playHealthFeedback("select");apply(id,true)}}
 return <nav ref={nav} className="health-main-nav health-r6-nav" aria-label="Seções de Saúde">
 <div className="health-r6-nav-scroll">{links.map(({id,label,Icon})=><a key={id} href={"#"+id} aria-current={current===id?"location":undefined} onClick={event=>{event.preventDefault();if(window.location.hash!=="#"+id)window.history.pushState(null,"","#"+id);select(id)}}>{current===id&&<motion.i aria-hidden="true" layoutId="health-nav-pill" transition={reduced?{duration:0}:{type:"spring",stiffness:450,damping:36}}/>}<Icon size={17}/><span>{label}</span></a>)}</div>
 <button className="health-sound-button" type="button" aria-label={muted?"Ativar sons de Saúde":"Silenciar sons de Saúde"} aria-pressed={!muted} title={muted?"Ativar efeitos sonoros":"Silenciar efeitos sonoros"} onClick={()=>{setHealthFeedbackMuted(!muted);if(muted)playHealthFeedback("select")}}>{muted?<VolumeX size={17}/>:<Volume2 size={17}/>}</button>
 </nav>
}
