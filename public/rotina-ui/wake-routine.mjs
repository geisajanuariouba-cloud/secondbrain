import {iso,norm} from "./model.mjs?v=15";
import {adaptivePlan,validateAdaptiveConfig} from "./wake-adaptive.mjs?v=3";

// Only the authenticated server response supplies the owner's private template.
export function validateWakeTemplate(value){
 const valid=s=>s&&typeof s.key==="string"&&/^[a-z0-9_-]{1,40}$/.test(s.key)&&
  typeof s.title==="string"&&s.title.trim().length>0&&s.title.length<=180&&
  typeof s.area==="string"&&s.area.trim().length>0&&s.area.length<=40&&
  Number.isInteger(s.duration)&&s.duration>=1&&s.duration<=180;
 if(![2,3].includes(value?.version)||!Array.isArray(value.morning)||value.morning.length!==7||
  !Array.isArray(value.evening)||value.evening.length!==5||!valid(value.fixed)||
  !Number.isInteger(value.fixed.start)||value.fixed.start<0||value.fixed.start+value.fixed.duration>1440)return false;
 const all=[...value.morning,value.fixed,...value.evening];
 return all.every(valid)&&new Set(all.map(s=>s.key)).size===13&&(value.version!==3||validateAdaptiveConfig(value.adaptive,value.morning,all.map(s=>s.key)));
}
export {adaptivePlan};
export function parseWakeTime(value){
 const match=typeof value==="string"?/^([01]\d|2[0-3]):([0-5]\d)$/.exec(value):null;
 return match?Number(match[1])*60+Number(match[2]):null;
}
const minuteNow=(now)=>Math.min(1440,now.getHours()*60+now.getMinutes());
const knownSlot=x=>Number.isInteger(x?.start)&&Number.isInteger(x?.duration)&&x.duration>0&&x.start>=0&&x.start+x.duration<=1440;
const normalizedTitle=s=>norm(String(s??"")).replace(/[.!?]+$/,"").replace(/\s+/g," ");
const scheduledId=(date,key)=>"wake-v1:"+date+":"+key; // Preserve previous generated IDs.
const areaFor=(state,name)=>state.categories?.find(c=>c.name===name&&c.hidden)?.alias||name;
const placed=slots=>slots.filter(x=>x.start!==null).length;

// Exact identifiers take precedence. Match manual items one-to-one so two
// different steps with the same title do not both disappear on one match.
function matchExisting(items,otherItems,template,date){
 const groups=[...template.morning.map(spec=>({spec,phase:"morning"})),{spec:template.fixed,phase:"fixed"},...template.evening.map(spec=>({spec,phase:"evening"}))];
 const matches=new Map(),used=new Set();
 const titleCount=new Map();
 for(const {spec} of groups){const t=normalizedTitle(spec.title);titleCount.set(t,(titleCount.get(t)??0)+1);}
 for(const {spec} of groups){
  const id=scheduledId(date,spec.key),item=items.find(x=>x.id===id);
  if(item||otherItems.some(x=>x.id===id)){matches.set(spec.key,item??null);if(item)used.add(item);}
 }
 for(const {spec,phase} of groups){
  if(matches.has(spec.key))continue;
  const title=normalizedTitle(spec.title);
  const candidates=items.filter(x=>!used.has(x)&&!String(x.id).startsWith("wake-v1:"+date+":")&&normalizedTitle(x.title)===title);
  const near=x=>knownSlot(x)&&(phase==="fixed"?x.start===spec.start:phase==="morning"?x.start<1080:x.start>=1080);
  // Identically titled morning/evening steps are distinct. A manual task in
  // the other phase cannot suppress this step; an unscheduled one counts once.
  const item=candidates.find(near)??candidates.find(x=>!knownSlot(x))??(titleCount.get(title)===1?candidates[0]:null);
  if(item){matches.set(spec.key,item);used.add(item);}
 }
 return matches;
}

// Deliberately overlap existing commitments, constrained only by calendar day.
function morningPlan(specs,matches,from){
 let cursor=from;
 return specs.flatMap(spec=>{
  const start=cursor+spec.duration<=1440?cursor:null;
  cursor+=spec.duration;
  return matches.has(spec.key)?[]:[{spec,start,fixed:false}];
 });
}
function eveningPlan(specs,matches){
 let cursor=1440-specs.reduce((total,spec)=>total+spec.duration,0);
 return specs.flatMap(spec=>{
  const start=cursor;
  cursor+=spec.duration;
  return matches.has(spec.key)?[]:[{spec,start,fixed:false}];
 });
}
function matchPlanned(items,otherItems,plans,date){
 const matches=new Set(),used=new Set();
 for(const p of plans){const id=scheduledId(date,p.spec.key),item=items.find(x=>x.id===id);
  if(item||otherItems.some(x=>x.id===id)){matches.add(p.spec.key);if(item)used.add(item);}
 }
 for(const p of plans){
  if(matches.has(p.spec.key))continue;
  const title=normalizedTitle(p.spec.title);
  const candidates=items.filter(x=>!used.has(x)&&!String(x.id).startsWith("wake-v1:"+date+":")&&normalizedTitle(x.title)===title);
  const sameTime=candidates.find(x=>knownSlot(x)&&x.start===p.start);
  const samePhase=candidates.filter(x=>knownSlot(x)&&p.start!==null&&Math.abs(x.start-p.start)<=60).sort((a,b)=>Math.abs(a.start-p.start)-Math.abs(b.start-p.start))[0];
  const unscheduled=candidates.find(x=>!knownSlot(x)),unique=plans.filter(x=>normalizedTitle(x.spec.title)===title).length===1;
  const item=p.priority==="now"?candidates.find(x=>knownSlot(x)&&x.start===p.start&&x.priority==="now"):(sameTime??samePhase??unscheduled??(unique?candidates[0]:null));
  if(item){matches.add(p.spec.key);used.add(item);}
 }
 return matches;
}
function applyAdaptive(state,template,now,date,from,wakeTime,lunchChoice,original,items,otherItems){
 const result=adaptivePlan(template,from,lunchChoice);
 const matches=matchPlanned(items,otherItems,result.plans,date);
 const plans=result.plans.filter(p=>!matches.has(p.spec.key));
 const newItems=plans.map(({spec,start,fixed,detail,priority})=>({
  id:scheduledId(date,spec.key),title:spec.title,area:areaFor(state,spec.area),start,duration:spec.duration,
  fixed:fixed&&start!==null,done:false,priority:priority??"medium",type:"task",origin:"wake-routine-v1",
  detail:detail|| (start===null?"Esta etapa não coube no período restante. Ficou sem horário.":"")
 }));
 const scheduled=placed(plans),unscheduled=plans.length-scheduled,appliedAt=now.toISOString(),existing=matches.size,plannedCount=result.plans.length;
 const wakeRoutine={version:3,appliedAt,createdCount:newItems.length,scheduledCount:scheduled,unscheduledCount:unscheduled,existingCount:existing,plannedCount,wakeTime:wakeTime??String(Math.floor(from/60)).padStart(2,"0")+":"+String(from%60).padStart(2,"0"),lunchChoice};
 return {state:{...state,days:{...state.days,[date]:{...original,items:[...items,...newItems],wakeRoutine}}},date,
  alreadyApplied:false,created:newItems.length,scheduled,unscheduled,existing,appliedAt,fixedUnavailable:result.lunchAt===null,fixedTitle:template.fixed.title,waterTotal:result.waterTotal,waterScheduled:result.waterScheduled};
}
export function applyWakeRoutine(state,template,now=new Date(),wakeTime,lunchChoice="normal"){
 if(!validateWakeTemplate(template))throw Error("Rotina padrão indisponível");
 if(!(now instanceof Date)||!Number.isFinite(now.valueOf()))throw Error("Horário do dia inválido");
 const date=iso(now),from=wakeTime===undefined?minuteNow(now):parseWakeTime(wakeTime);
 if(from===null)throw Error("Horário de despertar inválido");
 const original=state.days?.[date]??{items:[],questions:[]};
 // A v1 or v2 marker means the day has already been generated. Never recreate
 // moved, deleted or completed steps on a second click or during deployment.
 if(original.wakeRoutine)return {state,date,alreadyApplied:true,created:0,scheduled:0,unscheduled:0,existing:0,appliedAt:original.wakeRoutine.appliedAt};
 const items=original.items.slice();
 const otherItems=Object.entries(state.days??{}).filter(([d])=>d!==date).flatMap(([,v])=>v.items??[]).concat(state.inbox??[]);
 if(template.version===3)return applyAdaptive(state,template,now,date,from,wakeTime,lunchChoice,original,items,otherItems);
 const matches=matchExisting(items,otherItems,template,date);
 const fixedSpec=template.fixed;
 const fixed=matches.has(fixedSpec.key)?[]:[{spec:fixedSpec,start:fixedSpec.start,fixed:true}];
 const night=eveningPlan(template.evening,matches);
 const morning=morningPlan(template.morning,matches,from);
 const plans=[...morning,...fixed,...night];
 const newItems=plans.map(({spec,start,fixed})=>({
  id:scheduledId(date,spec.key),title:spec.title,area:areaFor(state,spec.area),start,duration:spec.duration,
  fixed:fixed&&start!==null,done:false,priority:"medium",type:"task",origin:"wake-routine-v1",
  detail:start!==null?"":"Esta etapa ultrapassaria a meia-noite. Ficou sem horário."
 }));
 const scheduled=placed(plans),unscheduled=plans.length-scheduled,appliedAt=now.toISOString(),existing=matches.size;
 const wakeRoutine={version:2,appliedAt,createdCount:newItems.length,scheduledCount:scheduled,unscheduledCount:unscheduled,existingCount:existing};
 return {state:{...state,days:{...state.days,[date]:{...original,items:[...items,...newItems],wakeRoutine}}},date,
  alreadyApplied:false,created:newItems.length,scheduled,unscheduled,existing,appliedAt,
  fixedUnavailable:false,fixedTitle:null};
}


// Remove unfinished tasks generated for this exact date, including moved tasks.
// Preserve completed history and all manual tasks.
export function cancelWakeRoutine(state,date){
 const original=state.days?.[date];
 if(!original?.wakeRoutine)return {state,date,removed:0,preservedCompleted:0,cancelled:false};
 const prefix="wake-v1:"+date+":";
 const generated=x=>x?.origin==="wake-routine-v1"&&String(x.id).startsWith(prefix);
 let removed=0,preservedCompleted=0;
 const keep=x=>{
  if(!generated(x))return true;
  if(x.done){preservedCompleted++;return true;}
  removed++;return false;
 };
 const days=Object.fromEntries(Object.entries(state.days).map(([d,value])=>[d,{...value,items:(value.items??[]).filter(keep)}]));
 delete days[date].wakeRoutine;
 const inbox=state.inbox?.filter(keep);
 return {state:{...state,days,...(inbox?{inbox}:{})},date,removed,preservedCompleted,cancelled:true};
}
