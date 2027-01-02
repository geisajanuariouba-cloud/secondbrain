"use client";
import {useEffect,useState} from "react";
import {Activity,CalendarDays,Camera,Droplets,Dumbbell,Moon,Stethoscope,Utensils} from "lucide-react";
const links=[
 {id:"visao-saude",label:"Visão geral",Icon:Activity},
 {id:"academia",label:"Treinos",Icon:Dumbbell},
 {id:"evolucao",label:"Evolução",Icon:Camera},
 {id:"alimentacao",label:"Alimentação",Icon:Utensils},
 {id:"agua",label:"Água",Icon:Droplets},
 {id:"bem-estar",label:"Bem-estar",Icon:Moon},
 {id:"agenda-saude",label:"Agenda",Icon:CalendarDays},
 {id:"consultas-saude",label:"Assistentes",Icon:Stethoscope},
];
export default function HealthNavigation(){
 const [current,setCurrent]=useState("visao-saude");
 useEffect(()=>{
  const update=()=>{const hash=window.location.hash.slice(1);if(links.some(l=>l.id===hash))setCurrent(hash)};
  update();window.addEventListener("hashchange",update);
  // Scroll position highlights the section in use without modifying the URL.
  let raf=0;
  const scroll=()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;const active=links.map(l=>({id:l.id,top:document.getElementById(l.id)?.getBoundingClientRect().top??Infinity})).filter(l=>l.top<=150).sort((a,b)=>b.top-a.top)[0];if(active)setCurrent(active.id)})};
  window.addEventListener("scroll",scroll,{passive:true});
  return()=>{window.removeEventListener("hashchange",update);window.removeEventListener("scroll",scroll);cancelAnimationFrame(raf)}
 },[]);
 return <nav className="health-main-nav" aria-label="Seções de Saúde">{links.map(({id,label,Icon})=><a key={id} href={"#"+id} aria-current={current===id?"location":undefined} onClick={()=>setCurrent(id)}><Icon size={17}/><span>{label}</span></a>)}</nav>
}
