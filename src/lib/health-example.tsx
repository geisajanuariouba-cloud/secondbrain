"use client";
import {createContext,useContext,useMemo,useState,Fragment,type ReactNode} from "react";
import {todayLocalISO} from "./date-utils";
import {shiftDay} from "./health-overview";
import {DEFAULT_PLANS,TRAINING_KEY,type TrainingSession} from "./health-training";
import {INITIAL_STOCK,MEAL_PLAN} from "./nutrition";
import type {HealthPhoto,PhotoAngle} from "./health-photos";
import {Sparkles} from "lucide-react";
import {playHealthFeedback} from "./health-feedback";

export type HealthStore=Pick<Storage,"getItem"|"setItem"|"removeItem"|"key"|"length">;
const browser:HealthStore={
 getItem:k=>typeof window==="undefined"?null:window.localStorage.getItem(k),
 setItem:(k,v)=>{if(typeof window!=="undefined")window.localStorage.setItem(k,v)},
 removeItem:k=>{if(typeof window!=="undefined")window.localStorage.removeItem(k)},
 key:i=>typeof window==="undefined"?null:window.localStorage.key(i),
 get length(){return typeof window==="undefined"?0:window.localStorage.length}
};
export function createExampleStore(today:string):HealthStore{
 const values=new Map<string,string>();
 const seed=(k:string,v:unknown)=>values.set(k,JSON.stringify(v));
 const dates=Array.from({length:56},(_,i)=>shiftDay(today,i-55));
 const workouts:TrainingSession[]=[],checkins=[],logs=[],coach=[],measures=[];
 for(const [i,date] of dates.entries()){
  const offset=55-i,plan=DEFAULT_PLANS[(i+5)%Math.min(4,DEFAULT_PLANS.length)];
  if(offset%7!==1&&offset%7!==4){
   const category=offset===0?"A":plan.id,chosen=DEFAULT_PLANS.find(p=>p.id===category)??plan;
   const session:TrainingSession={id:"example-"+date,date,category,startedAt:Date.parse(date+"T17:00:00"),finishedAt:Date.parse(date+"T17:45:00"),durationSeconds:(28+i%17)*60,finished:true,exercises:chosen.exercises.map((e,j)=>({name:e.name,muscle:[],target:{sets:e.sets,reps:e.reps,rest:e.rest},sets:Array.from({length:e.sets},(_,k)=>({number:k+1,reps:e.reps,loadKg:5+(i+j)%8*2.5,completed:true}))}))};
   workouts.push(session);logs.push({id:"training-"+session.id,date,treino:category,notes:"Treino de exemplo · sessão concluída"});
  }else if(offset%7===4){
   const c={id:"example-coach-"+date,date,exercise:"Agachamento livre",category:"A",targets:{sets:3,reps:12},sets:[1,2,3].map(number=>({number,reps:12,completed:true})),finished:true};
   coach.push(c);logs.push({id:"coach-"+date+"-A",date,treino:"A",notes:"Personal IA · exemplo de 3 séries"});
  }
  checkins.push({date,sleep:offset===0?7.5:7+(i%6)*.2,...(offset===0?{sleepStart:"23:30",sleepEnd:"07:00"}:{}),energy:offset===0?3.5:3+i%3,mood:offset===0?3:3+(i+1)%3,stress:offset===0?1.5:1+i%3,steps:4300+(i*479)%5100,heartRate:65+(i*3)%13,note:offset===0?"Exemplo: caminhada e pausa para descanso.":""});
  const volume=offset===0?1750:1250+(i%5)*250;
  const portions=Array.from({length:Math.ceil(volume/500)},(_,j)=>({id:"example-water-"+date+"-"+j,ml:Math.min(500,volume-j*500),time:date+"T"+String(8+j*3).padStart(2,"0")+":15:00",source:"portion"}));
  seed("agua-"+date,Math.floor(volume/250));seed("health-water-"+date,{version:1,entries:portions,legacyGlasses:Math.floor(volume/250)});
  const choices=MEAL_PLAN.filter(m=>m.id!=="suplementacao"&&!m.onlyTraining&&!m.optional);
  const log=Object.fromEntries(choices.slice(0,offset===0?4:3+i%3).map(m=>[m.id,{done:true,usedPlan:true,doneAt:date+"T"+m.time+":00",note:"Registro fictício"}]));
  seed("alimentacao-log-"+date,log);seed("alimentacao-training-"+date,offset%7!==1);
  if(i%7===6)measures.push({date,weight:68+(i%4)*.1,waist:78,hip:96,arm:29,thigh:54,bodyFat:25});
 }
 seed(TRAINING_KEY,workouts.reverse());seed("academia-logs",logs.reverse());seed("academia-coach-sessions-v1",coach.reverse());
 seed("academia-checked-"+today,Object.fromEntries((DEFAULT_PLANS[0]?.exercises??[]).map(e=>[e.name,true])));
 seed("health-checkins-v1",checkins);
 seed("alimentacao-stock",INITIAL_STOCK.map((item,i)=>({...item,current:i%7===0?0:i%4===0?Math.max(0,item.alertAt/2):item.current})));
 seed("alimentacao-shopping",INITIAL_STOCK.slice(0,6).map((item,i)=>({id:"example-list-"+i,name:item.name,qty:item.weeklyNeeded,unit:item.unit,stockId:item.id,done:i===3,addedAt:today,...(i===3?{completedAt:today}:{})})));
 seed("alimentacao-medidas",measures);seed("saude-measurements",measures);
 seed("health-agenda-v1",[-7,-2,0,3,9,16].map((offset,i)=>({id:"example-appointment-"+i,date:shiftDay(today,offset),time:["10:00","14:30","11:00","15:00","08:45","13:00"][i],title:["Revisão de rotina","Acompanhamento alimentar","Consulta de acompanhamento","Avaliação de movimento","Revisão de hábitos","Consulta de retorno"][i],location:"Local fictício",note:"Compromisso de demonstração",done:offset<0})));
 seed("health-milestones-v1",[{id:"example-goal-1",title:"Organizar meus horários",steps:[{id:"a",title:"Conferir agenda",done:true},{id:"b",title:"Planejar pausas",done:true},{id:"c",title:"Revisar rotina",done:false}]},{id:"example-goal-2",title:"Acompanhar meus hábitos",steps:[{id:"d",title:"Registrar durante uma semana",done:true},{id:"e",title:"Rever registros",done:false}]}]);
 seed("consultas-Nutricionista",[{role:"user",content:"Como posso organizar os registros das refeições?",time:"09:20"},{role:"ai",content:"Exemplo de conversa: você pode organizar os registros por refeição e anotar o que consumiu. Este texto demonstra a interface, não é uma orientação alimentar personalizada.",time:"09:21"}]);
 seed("consultas-Personal",[{role:"user",content:"Onde acompanho as minhas séries?",time:"17:25"},{role:"ai",content:"Exemplo de conversa: abra Treinos e confira o histórico de sessões. Os dados desta conversa são fictícios.",time:"17:26"}]);
 return {getItem:k=>values.get(k)??null,setItem:(k,v)=>{if(values.get(k)===String(v))return;values.set(k,String(v));if(typeof window!=="undefined")window.dispatchEvent(new Event("health-example-change"))},removeItem:k=>{values.delete(k);if(typeof window!=="undefined")window.dispatchEvent(new Event("health-example-change"))},key:i=>Array.from(values.keys())[i]??null,get length(){return values.size}};
}
// Neutral, fully clothed illustrated mannequin, not a photograph or a transformation of the user.
export function examplePhotoRows(today:string):HealthPhoto[]{
 const rows:HealthPhoto[]=[];
 for(let i=0;i<4;i++){const date=shiftDay(today,-7*i);
 for(const angle of ["frente","costas","lado"] as PhotoAngle[]){
 const side=angle==="lado",back=angle==="costas";
 const body=side?'<path d="M145 99Q174 100 177 151L172 225L181 300L172 384H147L146 287L138 225L128 151Z"/><path d="M154 122Q182 151 165 221" stroke-width="19" fill="none" stroke-linecap="round"/>':'<path d="M131 99Q150 111 169 99L195 119L207 210L190 218L180 155L182 232L175 382H151L150 247L141 382H116L118 232L120 155L110 218L93 210L105 119Z"/>';
 const make=(sil:boolean)=>new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="320" height="460" viewBox="0 0 320 460"><defs><linearGradient id="b" x2="1" y2="1"><stop stop-color="'+(sil?"#79b9da":"#657a90")+'"/><stop offset="1" stop-color="'+(sil?"#204c77":"#233b54")+'"/></linearGradient><linearGradient id="g" y2="1"><stop stop-color="#e4edf3"/><stop offset="1" stop-color="#b5c9d8"/></linearGradient></defs>'+(sil?"":'<rect width="320" height="460" fill="url(#g)"/><path d="M0 400H320M60 0V400M260 0V400" stroke="#a3b4c6" opacity=".7"/><ellipse cx="150" cy="401" rx="70" ry="9" fill="#8499ad" opacity=".6"/>')+'<g fill="url(#b)" stroke="#33536b" stroke-width="2"><ellipse cx="'+(side?155:150)+'" cy="64" rx="'+(side?19:24)+'" ry="32"/><rect x="140" y="86" width="20" height="23" rx="9"/>'+body+'<path d="M115 382h26v10q-19 11-31 3ZM151 382h25l8 13q-18 6-33-3Z"/></g>'+(!sil?'<path d="M115 230H183M150 120V228" stroke="#9fbed5" fill="none" stroke-width="2" opacity=".45"/><text x="160" y="438" text-anchor="middle" fill="#34495d" font-family="Arial" font-size="13">ILUSTRAÇÃO · '+(side?"LATERAL":back?"COSTAS":"FRENTE")+'</text>':'')+'</svg>'],{type:"image/svg+xml"});
 rows.push({id:"example-photo-"+date+"-"+angle,date,angle,notes:"Imagem ilustrativa de demonstração; não representa uma pessoa real.",original:make(false),silhouette:make(true),createdAt:Date.parse(date+"T12:00:00")});
 }}return rows;
}
const Context=createContext({example:false,storage:browser,toggle:()=>{}});
export function useHealthData(){return useContext(Context)}
export function HealthExampleBoundary({navigation,children,className}:{navigation:ReactNode;children:ReactNode;className:string}){
 const [example,setExample]=useState(false);
 const storage=useMemo(()=>example?createExampleStore(todayLocalISO()):browser,[example]);
 return <Context.Provider value={{example,storage,toggle:()=>{playHealthFeedback("select");setExample(x=>!x)}}}>
 <div className={className} data-demo={example}>
 {navigation}
 <ExampleToolbar/>
 <Fragment key={example?"demo":"personal"}>{children}</Fragment>
 </div></Context.Provider>
}
function ExampleToolbar(){const {example,toggle}=useHealthData();return <div className="health-example-toolbar"><button className="health-example-toggle" type="button" aria-pressed={example} onClick={toggle}><Sparkles size={16}/>{example?"Sair do exemplo":"Ver exemplo"}</button>{example&&<span role="status">Modo exemplo em toda a Saúde · dados fictícios, alterações descartadas ao sair. Sem câmera, microfone ou consultas reais.</span>}</div>}
