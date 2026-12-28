import {iso,norm,space} from "./model.mjs?v=14";

// This module is public; never put someone's actual daily routine here.
// An authenticated server response supplies the owner's private template.
export function validateWakeTemplate(value){
 const valid=s=>s&&typeof s.key==="string"&&/^[a-z0-9_-]{1,40}$/.test(s.key)&&
  typeof s.title==="string"&&s.title.trim().length>0&&s.title.length<=180&&
  typeof s.area==="string"&&s.area.trim().length>0&&s.area.length<=40&&
  Number.isInteger(s.duration)&&s.duration>=1&&s.duration<=180;
 if(!value||!Array.isArray(value.morning)||value.morning.length!==6||
  !Array.isArray(value.evening)||value.evening.length!==4)return false;
 const all=[...value.morning,...value.evening];
 return all.every(valid)&&new Set(all.map(s=>s.key)).size===10;
}

const minuteNow=(now)=>Math.min(1440,now.getHours()*60+now.getMinutes()+Number(now.getSeconds()>0||now.getMilliseconds()>0));
const knownSlot=x=>Number.isInteger(x.start)&&Number.isInteger(x.duration)&&x.duration>0&&x.start>=0&&x.start+x.duration<=1440;
const normalizedTitle=s=>norm(String(s??"")).replace(/[.!?]+$/,"").replace(/\s+/g," ");
const scheduledId=(date,key)=>"wake-v1:"+date+":"+key;
const matches=(item,spec,date)=>item.id===scheduledId(date,spec.key)||normalizedTitle(item.title)===normalizedTitle(spec.title);
const areaFor=(state,name)=>state.categories?.find(c=>c.name===name&&c.hidden)?.alias||name;
const total=specs=>specs.reduce((sum,s)=>sum+s.duration,0);

// Find the last uninterrupted slot before the user's configured end of day.
// Existing appointments (completed or not) retain their times.
function latestSpace(items,duration,from,until){
 if(duration===0)return until;
 let cursor=until;
 for(const t of items.filter(knownSlot).sort((a,b)=>(b.start+b.duration)-(a.start+a.duration))){
  if(t.start>=cursor)continue;
  const end=t.start+t.duration;
  if(cursor-duration>=end)return cursor-duration>=from?cursor-duration:null;
  cursor=Math.min(cursor,t.start);
  if(cursor<from+duration)return null;
 }
 return cursor-duration>=from?cursor-duration:null;
}
function allocate(items,specs,from,until){
 const busy=items.filter(knownSlot).slice(),slots=[];
 let cursor=from,blocked=false;
 for(const s of specs){
  const start=blocked?null:space(busy,s.duration,cursor,until);
  slots.push({spec:s,start});
  if(start!==null){busy.push({start,duration:s.duration});cursor=start+s.duration;}else blocked=true;
  // Keep the next routine step after every previous scheduled step.
  // A step without a slot remains unscheduled; it is not silently shortened.
 }
 return slots;
}
const placed=slots=>slots.filter(x=>x.start!==null).length;

function eveningPlan(items,specs,nowMinute,preferredEnd){
 if(!specs.length)return [];
 const end=nowMinute>=preferredEnd?1440:preferredEnd;
 const earliest=Math.max(nowMinute,18*60);
 const duration=total(specs);
 const latest=latestSpace(items,duration,earliest,end);
 if(latest!==null)return allocate(items,specs,latest,end);
 // When a continuous block is unavailable, use individual gaps in the
 // evening. Prefer the customary end-of-day window when equally feasible.
 const near=allocate(items,specs,Math.max(earliest,preferredEnd-duration),end);
 const earlier=allocate(items,specs,earliest,end);
 return placed(earlier)>placed(near)?earlier:near;
}

/**
 * One explicit click, one local calendar day. Returns a new plan without
 * altering any preexisting task, never schedules in the past, and keeps
 * blocked steps in today's unscheduled tray. The durable marker is saved
 * atomically with the plan using the app's existing optimistic revision.
 */
export function applyWakeRoutine(state,template,now=new Date()){
 if(!validateWakeTemplate(template))throw Error("Rotina padrão indisponível");
 const morningRoutine=template.morning,eveningRoutine=template.evening;
 if(!(now instanceof Date)||!Number.isFinite(now.valueOf()))throw Error("Horário do dia inválido");
 const date=iso(now),from=minuteNow(now);
 const original=state.days?.[date]??{items:[],questions:[]};
 if(original.wakeRoutine)return {state,date,alreadyApplied:true,created:0,scheduled:0,unscheduled:0,existing:0,appliedAt:original.wakeRoutine.appliedAt};
 const items=original.items.slice();
 const allSpecs=[...morningRoutine,...eveningRoutine];
 // Respect manually configured or copied same-day tasks, including completed
 // ones. Stable generated IDs also prevent duplicates after a task was moved.
 const otherItems=Object.entries(state.days??{}).filter(([d])=>d!==date).flatMap(([,v])=>v.items??[]).concat(state.inbox??[]);
 const exists=s=>items.some(x=>matches(x,s,date))||otherItems.some(x=>x.id===scheduledId(date,s.key));
 const missingMorning=morningRoutine.filter(s=>!exists(s));
 const missingEvening=eveningRoutine.filter(s=>!exists(s));
 const existing=allSpecs.length-missingMorning.length-missingEvening.length;
 const preferredEnd=Number.isInteger(state.end)&&state.end>=18*60+45&&state.end<=1439?state.end:22*60;
 const night=eveningPlan(items,missingEvening,from,preferredEnd);
 const firstNight=night.find(x=>x.start!==null)?.start??Math.max(from,preferredEnd-total(eveningRoutine));
 const reserved=[...items,...night.filter(x=>x.start!==null).map(x=>({start:x.start,duration:x.spec.duration}))];
 const morning=allocate(reserved,missingMorning,from,Math.min(1440,firstNight));
 const plans=[...morning,...night];
 const newItems=plans.map(({spec,start})=>({
  id:scheduledId(date,spec.key),title:spec.title,area:areaFor(state,spec.area),start,duration:spec.duration,
  fixed:false,done:false,priority:"medium",type:"task",origin:"wake-routine-v1",
  detail:start===null?"Sem horário livre para esta etapa da rotina de hoje.":""
 }));
 const scheduled=placed(plans),unscheduled=plans.length-scheduled,appliedAt=now.toISOString();
 const wakeRoutine={version:1,appliedAt,createdCount:newItems.length,scheduledCount:scheduled,unscheduledCount:unscheduled,existingCount:existing};
 return {state:{...state,days:{...state.days,[date]:{...original,items:[...items,...newItems],wakeRoutine}}},date,
  alreadyApplied:false,created:newItems.length,scheduled,unscheduled,existing,appliedAt};
}
