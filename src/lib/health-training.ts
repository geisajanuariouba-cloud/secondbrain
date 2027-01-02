export type TrainingSet = {number:number;reps:number;loadKg:number|null;completed:boolean;durationSeconds?:number};
export type TrainingExercise = {name:string;muscle:string[];sets:TrainingSet[];target?:{sets:number;reps:number;rest:number}};
export type TrainingSession = {id:string;date:string;category:string;startedAt:number;finishedAt?:number;durationSeconds:number;finished:boolean;exercises:TrainingExercise[]};
export const TRAINING_KEY = "academia-training-sessions-v1";
export const TRAINING_PLANS_KEY = "academia-workout-plans-v1";
export type ExerciseMotion = "squat"|"extension"|"hinge"|"pull"|"curl"|"press"|"pushdown"|"raise"|"pushup"|"jack"|"row"|"bridge"|"plank"|"lunge";
export type ExerciseCatalogItem = {name:string; muscle:string[];category:string;equipment:"Livre"|"Halteres"|"Máquina"|"Cabo"|"Barra";motion:ExerciseMotion;sets:number;reps:number;rest:number;focus:"Força"|"Resistência"|"Mobilidade";time:number;description:string};
export type ExercisePlan = {name:string; sets:number; reps:number; rest:number};
export type WorkoutPlan = {id:string;label:string;exercises:ExercisePlan[]};
export const CATALOG:ExerciseCatalogItem[]=[
 {name:"Agachamento livre",muscle:["Quadríceps","Glúteos"],category:"A",equipment:"Livre",motion:"squat",sets:4,reps:12,rest:60,focus:"Força",time:6,description:"Flexão e extensão de quadris e joelhos."},
 {name:"Cadeira extensora",muscle:["Quadríceps"],category:"A",equipment:"Máquina",motion:"extension",sets:3,reps:15,rest:60,focus:"Força",time:5,description:"Extensão de joelhos na máquina."},
 {name:"Stiff",muscle:["Posterior","Glúteos"],category:"A",equipment:"Halteres",motion:"hinge",sets:4,reps:12,rest:75,focus:"Força",time:6,description:"Movimento de dobradiça do quadril."},
 {name:"Puxada frontal",muscle:["Costas"],category:"B",equipment:"Cabo",motion:"pull",sets:4,reps:12,rest:60,focus:"Força",time:6,description:"Puxada vertical com os braços."},
 {name:"Rosca direta",muscle:["Bíceps"],category:"B",equipment:"Halteres",motion:"curl",sets:3,reps:12,rest:60,focus:"Força",time:5,description:"Flexão dos cotovelos."},
 {name:"Desenvolvimento",muscle:["Ombros"],category:"C",equipment:"Halteres",motion:"press",sets:4,reps:10,rest:75,focus:"Força",time:6,description:"Elevação vertical acima dos ombros."},
 {name:"Tríceps corda",muscle:["Tríceps"],category:"C",equipment:"Cabo",motion:"pushdown",sets:3,reps:15,rest:60,focus:"Força",time:5,description:"Extensão dos cotovelos no cabo."},
 {name:"Abdominal infra",muscle:["Abdomen"],category:"D",equipment:"Livre",motion:"raise",sets:4,reps:20,rest:45,focus:"Resistência",time:5,description:"Movimento de pernas e quadril deitado."},
 {name:"Flexão com joelhos",muscle:["Peito","Tríceps","Ombros"],category:"Livre",equipment:"Livre",motion:"pushup",sets:3,reps:10,rest:45,focus:"Força",time:5,description:"Flexão de braços com apoio dos joelhos."},
 {name:"Polichinelo",muscle:["Cardio","Pernas","Ombros"],category:"E",equipment:"Livre",motion:"jack",sets:3,reps:15,rest:30,focus:"Resistência",time:4,description:"Abertura e fechamento de braços e pernas."},
 {name:"Remada com halter",muscle:["Costas","Bíceps"],category:"B",equipment:"Halteres",motion:"row",sets:3,reps:12,rest:60,focus:"Força",time:5,description:"Puxada de halter em direção ao tronco."},
 {name:"Ponte de glúteos",muscle:["Glúteos","Posterior"],category:"A",equipment:"Livre",motion:"bridge",sets:3,reps:12,rest:45,focus:"Força",time:5,description:"Elevação do quadril deitado."},
 {name:"Afundo",muscle:["Quadríceps","Glúteos"],category:"A",equipment:"Livre",motion:"lunge",sets:3,reps:10,rest:60,focus:"Força",time:6,description:"Flexão alternada das pernas em base dividida."},
];
const labels:Record<string,string>={A:"Inferiores",B:"Costas & bíceps",C:"Ombros & tríceps",D:"Core",E:"Cardio",Livre:"Livre"};
export const PLAN_LABELS=labels;
export const DEFAULT_PLANS:WorkoutPlan[]=Object.entries(labels).map(([id,label])=>({id,label,exercises:CATALOG.filter(x=>x.category===id && (id==="Livre"||id==="E"||["Agachamento livre","Cadeira extensora","Stiff","Puxada frontal","Rosca direta","Desenvolvimento","Tríceps corda","Abdominal infra"].includes(x.name))).map(x=>({name:x.name,sets:x.sets,reps:x.reps,rest:x.rest}))}));
export function catalogItem(name:string){return CATALOG.find(x=>x.name===name);}
export function replacePlanExercise(plan:WorkoutPlan,index:number,name:string):WorkoutPlan{
 const ex=catalogItem(name);if(!ex||!plan.exercises[index]||plan.exercises.some((x,i)=>i!==index&&x.name===name))return plan;
 return {...plan,exercises:plan.exercises.map((x,i)=>i===index?{name,sets:ex.sets,reps:ex.reps,rest:ex.rest}:x)};
}
export function movePlanExercise(plan:WorkoutPlan,from:number,to:number):WorkoutPlan{
 if(!Number.isInteger(from)||!Number.isInteger(to)||from===to||from<0||to<0||from>=plan.exercises.length||to>=plan.exercises.length)return plan;
 const items=[...plan.exercises];const moved=items.splice(from,1)[0];items.splice(to,0,moved);return {...plan,exercises:items};
}
export function hasCompletedSets(session:TrainingSession){return session.exercises.some(e=>e.sets.some(s=>s.completed));}
export function trainingTotals(sessions:TrainingSession[]){
 let sets=0,reps=0,loadVolume=0,loadKnown=0,durationSeconds=0,workouts=0;
 for(const s of sessions){if(!hasCompletedSets(s))continue;durationSeconds+=Math.max(0,s.durationSeconds||0);if(s.finished)workouts++;
  for(const e of s.exercises)for(const x of e.sets){if(!x.completed)continue;sets++;reps+=x.reps;if(x.loadKg!==null&&Number.isFinite(x.loadKg)){loadVolume+=x.loadKg*x.reps;loadKnown++;}}
 }return {sets,reps,loadVolume,loadKnown,durationSeconds,workouts};
}
export function recordTrainingSet(session:TrainingSession,exerciseName:string,set:TrainingSet,elapsed:number):TrainingSession{
 if(session.finished||!set.completed||!Number.isInteger(set.reps)||set.reps<1||set.reps>999||!Number.isInteger(set.number)||set.number<1||set.number>20||(set.loadKg!==null&&(!Number.isFinite(set.loadKg)||set.loadKg<0||set.loadKg>2000)))return session;
 const found=session.exercises.find(e=>e.name===exerciseName);if(!found||found.sets.some(s=>s.number===set.number && s.completed))return session;
 return {...session,durationSeconds:Math.max(session.durationSeconds,Math.floor(elapsed||0)),exercises:session.exercises.map(e=>e.name===exerciseName?{...e,sets:[...e.sets.filter(s=>s.number!==set.number),set].sort((a,b)=>a.number-b.number)}:e)};
}
export function upsertTrainingSession(sessions:TrainingSession[],s:TrainingSession){return [s,...sessions.filter(x=>x.id!==s.id)];}
export function readSessions(storage:Pick<Storage,"getItem">|undefined=typeof window==="undefined"?undefined:window.localStorage):TrainingSession[]{if(!storage)return [];try{const r=JSON.parse(storage.getItem(TRAINING_KEY)??"[]");return Array.isArray(r)?r:[];}catch{return [];}}
export function readPlans(storage:Pick<Storage,"getItem">|undefined=typeof window==="undefined"?undefined:window.localStorage):WorkoutPlan[]{if(!storage)return DEFAULT_PLANS;try{const r=JSON.parse(storage.getItem(TRAINING_PLANS_KEY)??"null");if(!Array.isArray(r))return DEFAULT_PLANS;return DEFAULT_PLANS.map(p=>{const candidate=r.find((x:WorkoutPlan)=>x.id===p.id);return candidate&&Array.isArray(candidate.exercises)&&candidate.exercises.every((e:ExercisePlan)=>catalogItem(e.name)&&Number.isInteger(e.sets)&&e.sets>=1&&e.sets<=20&&Number.isInteger(e.reps)&&e.reps>=1&&e.reps<=999&&Number.isInteger(e.rest)&&e.rest>=0&&e.rest<=600)?candidate:p;});}catch{return DEFAULT_PLANS;}}
