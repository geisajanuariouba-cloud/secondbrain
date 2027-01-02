import type {TrainingSession} from "./health-training";
import type {CoachSession} from "../app/academia/pose-coach-model";
import type {LegacyWorkout} from "./health-overview";
const shift=(d:string,n:number)=>new Date(Date.parse(d+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);
/** Observational summary only: counts completed series, actual manual time, and partial camera repetitions as recorded. */
export function summarizeWorkoutOverview(today:string,range:7|30,sessions:TrainingSession[],coach:CoachSession[],legacy:LegacyWorkout[],catalog:{name:string;muscle:string[]}[]){
 const days=Array.from({length:range},(_,i)=>({date:shift(today,i-range+1),sets:0,reps:0,minutes:0,logged:false}));const groups=new Map<string,number>();
  const index=new Map(days.map(d=>[d.date,d]));
  for(const s of sessions){const day=index.get(s.date);if(!day)continue;let counted=0;for(const e of s.exercises)for(const set of e.sets)if(set.completed&&set.reps>0){day.sets++;day.reps+=set.reps;counted++;for(const group of (e.muscle?.length?e.muscle:catalog.find(x=>x.name===e.name)?.muscle??[])){groups.set(group,(groups.get(group)??0)+1)}}if(counted){day.logged=true;day.minutes+=Math.max(0,s.durationSeconds??0)/60}}
  for(const s of coach){const day=index.get(s.date);if(!day)continue;for(const set of s.sets){if(set.reps>0){day.logged=true;day.reps+=set.reps;if(set.completed){day.sets++;for(const group of catalog.find(x=>x.name===s.exercise)?.muscle??[]){groups.set(group,(groups.get(group)??0)+1)}}}}}
  for(const l of legacy){const day=index.get(l.date);if(day)day.logged=true}
  return {days,groups:[...groups].sort((a,b)=>b[1]-a[1]),activeDays:days.filter(d=>d.logged).length,sets:days.reduce((n,x)=>n+x.sets,0),reps:days.reduce((n,x)=>n+x.reps,0),minutes:Math.floor(days.reduce((n,x)=>n+x.minutes,0))};

}
