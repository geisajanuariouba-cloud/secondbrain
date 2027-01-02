/** Local, transparent scheduling support. It does not assess recovery or prescribe intensity. */
import type { ExercisePlan, TrainingSession, WorkoutPlan } from "./health-training";
import type { CoachSession } from "../app/academia/pose-coach-model";
import type { CheckIn, LegacyWorkout } from "./health-overview";

export const TODAY_TRAINING_KEY="academia-today-plan-v1";
export const MIN_PROTOCOL_DAYS=3;
export const RETURN_CATEGORY="Retomada";
export type Readiness="unknown"|"ready"|"tired"|"pain"|"rest";
export type TrainingMode="quick"|"complete";
type CatalogLike={name:string;muscle:string[]};
export type TrainingProposal={date:string;category:string;label:string;mode:TrainingMode;exercises:ExercisePlan[]};
export type Suggestion={kind:"check"|"rest"|"draft";title:string;message:string;reasons:string[];proposal?:TrainingProposal;lastDate?:string;daysSince?:number;recentGroups:string[]};
const iso=(s:unknown):s is string=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+"T00:00:00Z"));
const dayGap=(a:string,b:string)=>Math.round((Date.parse(a+"T00:00:00Z")-Date.parse(b+"T00:00:00Z"))/86400000);
const finite=(x:unknown):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
const validTargets=(e:ExercisePlan)=>e&&typeof e.name==="string"&&Number.isInteger(e.sets)&&e.sets>=1&&e.sets<=20&&Number.isInteger(e.reps)&&e.reps>=1&&e.reps<=999&&Number.isInteger(e.rest)&&e.rest>=0&&e.rest<=600;
const actualSet=(s:{completed?:boolean;reps?:number}|null|undefined)=>!!s&&finite(s.reps)&&s.reps>0;
const normalMuscle=(raw:string)=>String(raw).normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase().replace(/^peito$/,"peitoral").replace(/^posterior$/,"posteriores").replace(/^core$/,"abdomen");
function muscleLookup(name:string,catalog:CatalogLike[]){return (catalog.find(e=>e.name===name)?.muscle??[]).filter(x=>typeof x==="string"&&x.length>0)}
function groupKeys(raw:string){const m=normalMuscle(raw);return m==="pernas"?["quadriceps","gluteos","posteriores","panturrilhas"]:m==="cardio"?[]:[m]}
function planMuscles(plan:WorkoutPlan,catalog:CatalogLike[]){return new Set(plan.exercises.flatMap(e=>muscleLookup(e.name,catalog)).flatMap(groupKeys));}
export function buildTrainingSuggestion({today,plans,catalog,manual=[],coach=[],legacy=[],checkin,readiness="unknown",mode="quick",preferred}:{
 today:string;plans:WorkoutPlan[];catalog:CatalogLike[];manual?:TrainingSession[];coach?:CoachSession[];legacy?:LegacyWorkout[];checkin?:CheckIn;readiness?:Readiness;mode?:TrainingMode;preferred?:string;
}):Suggestion {
 const observed:{date:string;category:string;groups:string[]}[]=[];
 const seen=new Set<string>();
 const push=(id:string,date:string,category:string,groups:string[])=>{if(!iso(date)||date>today||seen.has(id))return;seen.add(id);observed.push({date,category,groups})};
 for(const s of manual){if(!s||typeof s.id!=="string"||!Array.isArray(s.exercises))continue;const done=s.exercises.filter(e=>e&&typeof e.name==="string"&&Array.isArray(e.sets)&&e.sets.some(actualSet));if(done.length)push("m:"+s.id,s.date,s.category,done.flatMap(e=>Array.isArray(e.muscle)&&e.muscle.length?e.muscle:muscleLookup(e.name,catalog)));if(done.length)seen.add("l:training-"+s.id)}
 for(const s of coach){if(!s||typeof s.id!=="string"||!Array.isArray(s.sets)||!s.sets.some(actualSet))continue;push("c:"+s.id,s.date,s.category,muscleLookup(s.exercise,catalog));seen.add("l:coach-"+s.date+"-"+s.category)}
 for(const l of legacy){if(l&&typeof l.id==="string"&&typeof l.treino==="string")push("l:"+l.id,l.date,l.treino,[])}
 const dates=[...new Set(observed.map(o=>o.date))].sort(),lastDate=dates.at(-1),daysSince=lastDate?dayGap(today,lastDate):undefined;
 const recent=observed.filter(o=>dayGap(today,o.date)<=1);
 const recentGroups=[...new Set(recent.flatMap(o=>o.groups).filter(x=>typeof x==="string"))];
 const base={lastDate,daysSince,recentGroups};
 const evidence=lastDate?[daysSince===0?"Há treino registrado hoje.":daysSince===1?"Último registro ontem.":`Último registro há ${daysSince} dias.`]:["Sem treino registrado neste histórico."];
 if(readiness==="pain")return {...base,kind:"rest",title:"Pausa primeiro.",message:"Se estiver com dor, não force o treino. Descanse e procure orientação profissional se persistir ou preocupar você.",reasons:evidence};
 if(readiness==="tired"||readiness==="rest")return {...base,kind:"rest",title:"Descanso também faz parte.",message:"Hoje você pode optar por uma pausa. Não é necessário compensar o volume depois.",reasons:evidence};
 if(daysSince===0)return {...base,kind:"rest",title:"Treino de hoje já registrado.",message:"Confira o que fez e respeite seu descanso. Se quiser continuar um registro parcial existente, retome apenas se estiver confortável.",reasons:evidence};
 if(readiness==="unknown")return {...base,kind:"check",title:"Como você está hoje?",message:checkin?.date===today&&finite(checkin.energy)&&checkin.energy<=2?"Seu último check-in de hoje indicava energia baixa. Se ainda estiver cansada, prefira uma pausa.":"Escolha como se sente antes de revisar uma ficha. Nenhum treino será marcado por você.",reasons:evidence};
 const valid=plans.filter(p=>p&&typeof p.id==="string"&&Array.isArray(p.exercises)&&p.exercises.length>0&&p.exercises.every(validTargets));
 if(!valid.length)return {...base,kind:"check",title:"Adicione sua ficha primeiro.",message:"Nenhuma ficha disponível para revisar. Você pode cadastrar os exercícios que já conhece.",reasons:evidence};
 const returning=daysSince!==undefined&&daysSince>=7;
 if(returning){
  // Retomada: only familiar movements with actual recorded reps, no prescribed load.
  const performed=new Map<string,number>();
  for(const session of manual)for(const ex of session.exercises??[])for(const set of ex.sets??[])if(iso(session.date)&&session.date<=today&&actualSet(set))performed.set(ex.name,Math.min(performed.get(ex.name)??Infinity,set.reps));
  for(const session of coach)for(const set of session.sets??[])if(iso(session.date)&&session.date<=today&&actualSet(set))performed.set(session.exercise,Math.min(performed.get(session.exercise)??Infinity,set.reps));
  const items=[...new Map(valid.flatMap(p=>p.exercises).filter(e=>performed.has(e.name)).map(e=>[e.name,e])).values()];
  const lower=(name:string)=>muscleLookup(name,catalog).flatMap(groupKeys).some(g=>["quadriceps","gluteos","posteriores","panturrilhas"].includes(g));
  const upper=(name:string)=>muscleLookup(name,catalog).flatMap(groupKeys).some(g=>["peitoral","costas","biceps","triceps","ombros"].includes(g));
  const a=items.find(e=>lower(e.name)),b=items.find(e=>upper(e.name)&&e.name!==a?.name);
  if(!a||!b)return {...base,kind:"check",title:"Retomada com cuidado.",message:"Ainda faltam registros de movimentos familiares de membros superiores e inferiores. Revise a retomada com orientação profissional; não vamos inventar uma ficha global.",reasons:evidence};
  const selected=[a,b];
  const extras=items.filter(e=>!selected.some(s=>s.name===e.name));
  if(mode==="complete"&&extras.length)selected.push(extras.find(e=>muscleLookup(e.name,catalog).flatMap(groupKeys).includes("abdomen"))??extras[0]);
  const exercises=selected.map(e=>({...e,sets:Math.min(e.sets,mode==="quick"?1:2),reps:Math.min(e.reps,performed.get(e.name)!),rest:Math.max(60,e.rest)}));
  return {...base,kind:"draft",title:"Retomada global leve.",message:"Movimentos conhecidos de grupos diferentes, sem compensar a pausa. Confirme somente se estiver confortável, reduza se necessário e descanse.",reasons:[...evidence,"Somente movimentos com repetições registradas e presentes nas fichas salvas.","Não aumentamos séries, repetições ou carga; mantenha a pausa e revise a execução.","Histórico não comprova recuperação."],proposal:{date:today,category:RETURN_CATEGORY,label:"Retomada global",mode,exercises}};
 }
 const observedGroups=new Set(recentGroups.flatMap(groupKeys));
 const recentCategories=new Set(recent.map(o=>o.category));
 // With only a legacy category log we cannot confidently identify the actual muscles. Avoid repeating any category named.
 const candidates=valid.filter(p=>!recentCategories.has(p.id)&&![...planMuscles(p,catalog)].some(m=>observedGroups.has(m)));
 if(!candidates.length&&recent.length)return {...base,kind:"rest",title:"Vale revisar os intervalos.",message:"As fichas disponíveis coincidem com grupos ou categorias registrados recentemente. Prefira descanso ou revisão com orientação profissional; o histórico não comprova recuperação.",reasons:[...evidence,"Não foi encontrada ficha sem sobreposição com o registro recente."]};
 const ranked=(candidates.length?candidates:valid).map(p=>{const groups=planMuscles(p,catalog);const matching=observed.filter(o=>o.category===p.id||o.groups.some(g=>groupKeys(g).some(m=>groups.has(m)))).map(o=>o.date).sort();const last=matching.at(-1);return {p,last:last??"",familiar:observed.some(o=>o.category===p.id)};}).sort((a,b)=>{
  // Familiar saved plans first. On break this avoids suggesting unfamiliar alternatives.
  if(a.familiar!==b.familiar)return a.familiar?-1:1;
  if(a.last!==b.last)return a.last.localeCompare(b.last);
  if(a.p.id===preferred)return -1;if(b.p.id===preferred)return 1;
  return a.p.id.localeCompare(b.p.id,"pt-BR");
 });
 const chosen=ranked[0].p;
 const exercises=(mode==="quick"?chosen.exercises.slice(0,Math.min(2,chosen.exercises.length)):chosen.exercises).map(e=>({...e,sets:mode==="quick"?Math.min(2,e.sets):e.sets}));
 const reasons=[...evidence];
 if(recent.length)reasons.push("Ficha sem sobreposição identificada no registro de ontem.");
 if(ranked[0].familiar)reasons.push("Ficha que já aparece nas suas sessões.");

 if(!lastDate)reasons.push("Sem histórico para avaliar frequência; escolha apenas o que já conhece.");
 if(checkin?.date===today&&finite(checkin.energy)&&checkin.energy<=2)reasons.push("Check-in de hoje indicava energia baixa. Se continuar cansada, não treine.");
 reasons.push("Os intervalos são observacionais, não prova de recuperação muscular.");
 return {...base,kind:"draft",title:"Uma ficha para revisar.",message:mode==="quick"?"Uma versão com menos exercícios e séries da ficha já disponível. Ajuste antes de confirmar.":"Ficha existente para revisão. Confirme somente o que for adequado para hoje; não aumentamos carga ou volume.",reasons,proposal:{date:today,category:chosen.id,label:chosen.label,mode,exercises}};
}
export function validateTrainingProposal(candidate:TrainingProposal,plans:WorkoutPlan[],today:string):boolean{
 if(!candidate||candidate.date!==today||!Array.isArray(candidate.exercises)||candidate.exercises.length<1||!["quick","complete"].includes(candidate.mode))return false;
 const isReturn=candidate.category===RETURN_CATEGORY;
 const base=isReturn?{label:"Retomada global",exercises:plans.flatMap(p=>p.exercises)}:plans.find(p=>p.id===candidate.category);if(!base||candidate.label!==base.label||new Set(candidate.exercises.map(e=>e.name)).size!==candidate.exercises.length)return false;
 if(isReturn&&candidate.exercises.length>(candidate.mode==="quick"?2:3))return false;
 return candidate.exercises.every(e=>{const old=base.exercises.find(b=>b.name===e.name);return validTargets(e)&&!!old&&e.sets<=Math.min(old.sets,isReturn?(candidate.mode==="quick"?1:2):20)&&e.reps<=old.reps&&e.rest>=Math.max(old.rest,isReturn?60:0);});
}
export function readTrainingProposal(storage:Pick<Storage,"getItem">,plans:WorkoutPlan[],today:string):TrainingProposal|null{
 try{const p=JSON.parse(storage.getItem(TODAY_TRAINING_KEY)??"null");return validateTrainingProposal(p,plans,today)?p:null;}catch{return null;}
}

export type ProtocolSource="manual"|"camera";
export type ProtocolDay={date:string;completedSets:number;recordedSets:number;plannedSets:number;reps:number;avgReps:number;knownLoad:boolean;volume:number};
export type ProtocolGroup={id:string;returning:boolean;exercise:string;source:ProtocolSource;targetSets:number;targetReps:number;rest:number|null;days:ProtocolDay[];dayCount:number;sampleReady:boolean;medianReps:number;completionPercent:number;medianVolume:number|null;volumeDays:number};
const median=(values:number[])=>{const v=[...values].sort((a,b)=>a-b),n=v.length;return n?n%2?v[(n-1)/2]:(v[n/2-1]+v[n/2])/2:0};
type ProtocolRow={returning:boolean;exercise:string;source:ProtocolSource;sets:number;reps:number;rest:number|null;date:string;done:{reps:number;loadKg?:number|null;completed:boolean}[]};
export function compareTrainingProtocols(manual:TrainingSession[]=[],coach:CoachSession[]=[],today?:string):ProtocolGroup[]{
 const rows:ProtocolRow[]=[],seen=new Set<string>();
 for(const s of manual){if(!s||typeof s.id!=="string"||seen.has("m:"+s.id)||!s.finished||!iso(s.date)||today&&s.date>today||!Array.isArray(s.exercises))continue;seen.add("m:"+s.id);
  for(const e of s.exercises){if(!e||typeof e.name!=="string"||!e.target||!Array.isArray(e.sets)||!validTargets({name:e.name,...e.target}))continue;const done=e.sets.filter(actualSet);if(done.length)rows.push({returning:s.category===RETURN_CATEGORY,exercise:e.name,source:"manual",sets:e.target.sets,reps:e.target.reps,rest:e.target.rest,date:s.date,done});}
 }
 for(const s of coach){if(!s||typeof s.id!=="string"||seen.has("c:"+s.id)||!s.finished||!iso(s.date)||today&&s.date>today||typeof s.exercise!=="string"||!s.targets||!Array.isArray(s.sets)||!validTargets({name:s.exercise,sets:s.targets.sets,reps:s.targets.reps,rest:0}))continue;seen.add("c:"+s.id);const done=s.sets.filter(actualSet);if(done.length)rows.push({returning:s.category===RETURN_CATEGORY,exercise:s.exercise,source:"camera",sets:s.targets.sets,reps:s.targets.reps,rest:null,date:s.date,done});}
 const grouped=new Map<string,{row:ProtocolRow;dates:Map<string,{completed:number;recorded:number;planned:number;reps:number;loadKnown:boolean;volume:number}>}>();
 for(const row of rows){const id=JSON.stringify([row.exercise,row.source,row.sets,row.reps,row.rest,row.returning]);let g=grouped.get(id);if(!g){g={row,dates:new Map};grouped.set(id,g);}
  const d=g.dates.get(row.date)??{completed:0,recorded:0,planned:0,reps:0,loadKnown:true,volume:0};d.recorded+=row.done.length;d.completed+=row.done.filter(x=>x.completed).length;d.planned+=row.sets;for(const s of row.done){d.reps+=s.reps;if(finite(s.loadKg))d.volume+=s.loadKg*s.reps;else d.loadKnown=false;}g.dates.set(row.date,d);
 }
 return [...grouped.entries()].map(([id,g])=>{const days=[...g.dates.entries()].map(([date,d])=>({date,completedSets:d.completed,recordedSets:d.recorded,plannedSets:d.planned,reps:d.reps,avgReps:d.recorded?d.reps/d.recorded:0,knownLoad:d.loadKnown,volume:d.volume})).sort((a,b)=>a.date.localeCompare(b.date));const volumeDays=days.filter(d=>d.knownLoad);return {id,returning:g.row.returning,exercise:g.row.exercise,source:g.row.source,targetSets:g.row.sets,targetReps:g.row.reps,rest:g.row.rest,days,dayCount:days.length,sampleReady:days.length>=MIN_PROTOCOL_DAYS,medianReps:median(days.map(d=>d.avgReps)),completionPercent:Math.round(days.reduce((n,d)=>n+Math.min(1,d.completedSets/d.plannedSets),0)/days.length*100),medianVolume:volumeDays.length>=MIN_PROTOCOL_DAYS?median(volumeDays.map(d=>d.volume)):null,volumeDays:volumeDays.length};}).sort((a,b)=>b.dayCount-a.dayCount||a.exercise.localeCompare(b.exercise,"pt-BR"));
}
