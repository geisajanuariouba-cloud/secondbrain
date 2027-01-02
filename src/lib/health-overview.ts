export const MUSCLES=["Peitoral","Ombros","Bíceps","Tríceps","Antebraços","Costas","Abdômen","Quadríceps","Glúteos","Posteriores","Panturrilhas"] as const;
export type Muscle=typeof MUSCLES[number];
export type Period="today"|"week"|"month"|"year"|"all";
export type CheckIn={date:string;sleep?:number;sleepStart?:string;sleepEnd?:string;energy?:number;mood?:number;stress?:number;steps?:number;heartRate?:number;note?:string};
export type SetEntry={number?:number;reps:number;loadKg?:number|null;completed:boolean;durationSeconds?:number};
export type ManualSession={id:string;date:string;category:string;durationSeconds:number;finished:boolean;exercises:{name:string;muscle:string[];sets:SetEntry[]}[]};
export type CoachEntry={id:string;date:string;exercise:string;category:string;sets:SetEntry[];finished:boolean;durationSeconds?:number};
export type LegacyWorkout={id:string;date:string;treino:string;notes?:string};
export type MuscleStat={sets:number;reps:number;volume:number;loadedSets:number;days:number};
type WorkoutDay={date:string;workouts:number;sets:number;reps:number;load:number;seconds:number;loadedSets:number;minutesKnown:boolean};
export const CHECKIN_KEY="health-checkins-v1";
export function parseArray<T>(raw:string|null):T[]{try{const value=JSON.parse(raw||"[]");return Array.isArray(value)?value:[]}catch{return []}}
const dateRe=/^\d{4}-\d{2}-\d{2}$/;
export function dateISO(d:Date){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
export function shiftDay(iso:string,delta:number){const d=new Date(iso+"T12:00:00");d.setDate(d.getDate()+delta);return dateISO(d)}
export function bounds(period:Period, today:string, earliest?:string):[string,string]{
 const days=period==="today"?1:period==="week"?7:period==="month"?30:365;
 return [period==="all"&&earliest&&dateRe.test(earliest)&&earliest<=today?earliest:shiftDay(today,period==="all"?-364:1-days),today]
}
export function within(date:string,start:string,end:string){return dateRe.test(date)&&date>=start&&date<=end}
const normalized=(v:string)=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export function muscleNames(name:string,tags:string[]=[]):Muscle[]{
 const muscleSet=new Set<Muscle>();
 for(const raw of tags){const t=normalized(raw);for(const m of MUSCLES){const n=normalized(m);if(n===t||n==="peitoral"&&t==="peito"||n==="posteriores"&&t==="posterior"||n==="abdomen"&&t==="core")muscleSet.add(m)}}
 if(muscleSet.size)return [...muscleSet];
 const x=normalized(name);
 const add=(...m:Muscle[])=>m.forEach(v=>muscleSet.add(v));
 if(/agachamento|leg press|afundo/.test(x))add("Quadríceps","Glúteos");
 else if(/extensora/.test(x))add("Quadríceps");
 else if(/stiff|flexora/.test(x))add("Posteriores","Glúteos");
 else if(/puxada|remada/.test(x))add("Costas","Bíceps");
 else if(/rosca/.test(x))add("Bíceps");
 else if(/desenvolvimento|elevacao lateral/.test(x))add("Ombros","Tríceps");
 else if(/triceps/.test(x))add("Tríceps");
 else if(/abdominal|prancha/.test(x))add("Abdômen");
 else if(/flexao|supino/.test(x))add("Peitoral","Tríceps","Ombros");
 else if(/panturrilha/.test(x))add("Panturrilhas");
 else if(/polichinelo/.test(x))add("Ombros","Quadríceps","Panturrilhas");
 return [...muscleSet];
}
const validN=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
export function aggregateTraining(manual:ManualSession[],coach:CoachEntry[],legacy:LegacyWorkout[],start:string,end:string){
 const muscles=Object.fromEntries(MUSCLES.map(m=>[m,{sets:0,reps:0,volume:0,loadedSets:0,dates:new Set<string>()}])) as Record<Muscle,Omit<MuscleStat,"days">&{dates:Set<string>}>;
 const days=new Map<string,WorkoutDay>();const seen=new Set<string>();
 const day=(date:string)=>{let d=days.get(date);if(!d){d={date,workouts:0,sets:0,reps:0,load:0,seconds:0,loadedSets:0,minutesKnown:false};days.set(date,d)}return d};
 const countSet=(date:string,name:string,tags:string[],s:SetEntry)=>{
  if(!s||!s.completed||!validN(s.reps))return;
  const d=day(date),load=validN(s.loadKg)?s.loadKg:null;d.sets++;d.reps+=s.reps;if(load!==null){d.load+=load*s.reps;d.loadedSets++}
  for(const m of muscleNames(name,tags)){const row=muscles[m];row.sets++;row.reps+=s.reps;row.dates.add(date);if(load!==null){row.loadedSets++;row.volume+=load*s.reps}}
 };
 for(const session of manual){if(!session||typeof session.id!=="string"||seen.has("manual-"+session.id)||!within(session.date,start,end)||!Array.isArray(session.exercises))continue;
  seen.add("manual-"+session.id); let done=0;for(const e of session.exercises){if(!e||typeof e.name!=="string"||!Array.isArray(e.sets))continue;for(const s of e.sets){if(s?.completed&&validN(s.reps)){countSet(session.date,e.name,Array.isArray(e.muscle)?e.muscle:[],s);done++}}}
  if(done&&session.finished){day(session.date).workouts++;seen.add("log-training-"+session.id)}
  if(done&&validN(session.durationSeconds)&&session.durationSeconds>0){const d=day(session.date);d.seconds+=session.durationSeconds;d.minutesKnown=true}
 }
 for(const session of coach){if(!session||typeof session.id!=="string"||typeof session.exercise!=="string"||seen.has("coach-"+session.id)||!within(session.date,start,end)||!Array.isArray(session.sets))continue;
  seen.add("coach-"+session.id);let done=0;for(const s of session.sets){if(s?.completed&&validN(s.reps)){countSet(session.date,session.exercise,[],s);done++}}
  if(done){const key="log-coach-"+session.date+"-"+session.category;if(!seen.has(key)){day(session.date).workouts++;seen.add(key)}if(validN(session.durationSeconds)&&session.durationSeconds>0){day(session.date).seconds+=session.durationSeconds;day(session.date).minutesKnown=true}}
 }
 for(const l of legacy){if(!l||typeof l.id!=="string"||!within(l.date,start,end)||seen.has("log-"+l.id))continue;seen.add("log-"+l.id);day(l.date).workouts++}
 const list=[...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
 const total=list.reduce((a,d)=>({workouts:a.workouts+d.workouts,sets:a.sets+d.sets,reps:a.reps+d.reps,load:a.load+d.load,seconds:a.seconds+d.seconds,loadedSets:a.loadedSets+d.loadedSets,minutesKnown:a.minutesKnown||d.minutesKnown}),{workouts:0,sets:0,reps:0,load:0,seconds:0,loadedSets:0,minutesKnown:false});
 return {total,days:list,muscles:Object.fromEntries(MUSCLES.map(m=>{const {dates,...v}=muscles[m];return [m,{...v,days:dates.size}]})) as Record<Muscle,MuscleStat>};
}
export function average(values:(number|undefined)[]){const known=values.filter(validN);return known.length?known.reduce((a,b)=>a+b,0)/known.length:null}
export function upsertCheckin(entries:CheckIn[],entry:CheckIn){return [...entries.filter(x=>x.date!==entry.date),entry].sort((a,b)=>a.date.localeCompare(b.date))}
const validSleepTime=(v:string|undefined):v is string=>typeof v==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function sleepHoursBetween(start:string|undefined,end:string|undefined):number|null {
 if(!validSleepTime(start)||!validSleepTime(end)||start===end)return null;
 const mins=(v:string)=>Number(v.slice(0,2))*60+Number(v.slice(3,5));
 return ((mins(end)-mins(start)+1440)%1440)/60;
}
export function readCheckin(input:Record<string,string>,date:string):CheckIn{
 const result:CheckIn={date};const rules={sleep:[0,24],energy:[.5,5],mood:[1,5],stress:[.5,5],steps:[0,100000],heartRate:[1,300]} as const;
 for(const key of Object.keys(rules) as (keyof typeof rules)[]){const raw=input[key]?.trim(),v=Number(raw?.replace(",","."));if(raw&&Number.isFinite(v)&&v>=rules[key][0]&&v<=rules[key][1])result[key]=v}
 if(validSleepTime(input.sleepStart))result.sleepStart=input.sleepStart;
 if(validSleepTime(input.sleepEnd))result.sleepEnd=input.sleepEnd;
 const duration=sleepHoursBetween(result.sleepStart,result.sleepEnd);
 if(duration!==null)result.sleep=duration;
 if(input.note?.trim())result.note=input.note.trim().slice(0,1000);return result;
}
