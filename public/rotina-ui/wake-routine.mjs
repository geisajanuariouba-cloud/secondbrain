import {iso,norm,space} from "./model.mjs?v=15";

// Only the authenticated server response supplies the owner's private template.
export function validateWakeTemplate(value){
 const valid=s=>s&&typeof s.key==="string"&&/^[a-z0-9_-]{1,40}$/.test(s.key)&&
  typeof s.title==="string"&&s.title.trim().length>0&&s.title.length<=180&&
  typeof s.area==="string"&&s.area.trim().length>0&&s.area.length<=40&&
  Number.isInteger(s.duration)&&s.duration>=1&&s.duration<=180;
 if(value?.version!==2||!Array.isArray(value.morning)||value.morning.length!==7||
  !Array.isArray(value.evening)||value.evening.length!==5||!valid(value.fixed)||
  !Number.isInteger(value.fixed.start)||value.fixed.start<0||value.fixed.start+value.fixed.duration>1440)return false;
 const all=[...value.morning,value.fixed,...value.evening];
 return all.every(valid)&&new Set(all.map(s=>s.key)).size===13;
}
const minuteNow=(now)=>Math.min(1440,now.getHours()*60+now.getMinutes()+Number(now.getSeconds()>0||now.getMilliseconds()>0));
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

// Latest available interval, never beyond the local calendar day.
function latestSpace(items,duration,from,until){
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
// Work backwards from midnight. If a late click or existing commitment makes
// a step impossible, keep it unscheduled, without altering existing tasks.
function eveningPlan(items,specs,matches,from){
 const busy=items.filter(knownSlot).slice(),slots=[];
 const earliest=Math.max(from,18*60);
 let cursor=1440;
 for(const spec of specs.slice().reverse()){
  if(matches.has(spec.key)){
   const prior=matches.get(spec.key);if(knownSlot(prior))cursor=Math.min(cursor,prior.start);
   continue;
  }
  const start=latestSpace(busy,spec.duration,earliest,cursor);
  slots.unshift({spec,start,fixed:false});
  if(start!==null){busy.push({start,duration:spec.duration});cursor=start;}
 }
 return slots;
}
function morningPlan(items,specs,matches,from,until){
 const busy=items.filter(knownSlot).slice(),slots=[];
 let cursor=from,blocked=false;
 for(let i=0;i<specs.length;i++){
  const spec=specs[i];
  if(matches.has(spec.key)){
   const prior=matches.get(spec.key);if(knownSlot(prior))cursor=Math.max(cursor,prior.start+prior.duration);
   continue;
  }
  const nextAnchor=specs.slice(i+1).map(s=>matches.get(s.key)).find(knownSlot);
  const end=nextAnchor?Math.min(until,nextAnchor.start):until;
  const start=blocked?null:space(busy,spec.duration,cursor,end);
  slots.push({spec,start,fixed:false});
  if(start!==null){busy.push({start,duration:spec.duration});cursor=start+spec.duration;}else blocked=true;
 }
 return slots;
}
export function applyWakeRoutine(state,template,now=new Date()){
 if(!validateWakeTemplate(template))throw Error("Rotina padrão indisponível");
 if(!(now instanceof Date)||!Number.isFinite(now.valueOf()))throw Error("Horário do dia inválido");
 const date=iso(now),from=minuteNow(now);
 const original=state.days?.[date]??{items:[],questions:[]};
 // A v1 or v2 marker means the day has already been generated. Never recreate
 // moved, deleted or completed steps on a second click or during deployment.
 if(original.wakeRoutine)return {state,date,alreadyApplied:true,created:0,scheduled:0,unscheduled:0,existing:0,appliedAt:original.wakeRoutine.appliedAt};
 const items=original.items.slice();
 const otherItems=Object.entries(state.days??{}).filter(([d])=>d!==date).flatMap(([,v])=>v.items??[]).concat(state.inbox??[]);
 const matches=matchExisting(items,otherItems,template,date);
 const fixedSpec=template.fixed;
 const fixed=matches.has(fixedSpec.key)?[]:[{
  spec:fixedSpec,start:from<=fixedSpec.start?space(items,fixedSpec.duration,fixedSpec.start,fixedSpec.start+fixedSpec.duration):null,fixed:true
 }];
 const fixedUnavailable=fixed.length>0&&fixed[0].start===null;
 const fixedReserved=fixed.filter(x=>x.start!==null).map(x=>({start:x.start,duration:x.spec.duration}));
 const night=eveningPlan([...items,...fixedReserved],template.evening,matches,from);
 const nightStarts=night.filter(x=>x.start!==null).map(x=>x.start).concat(template.evening.map(s=>matches.get(s.key)).filter(knownSlot).map(x=>x.start));
 const firstNight=nightStarts.length?Math.min(...nightStarts):Math.max(from,18*60);
 const reserved=[...items,...fixedReserved,...night.filter(x=>x.start!==null).map(x=>({start:x.start,duration:x.spec.duration}))];
 const morning=morningPlan(reserved,template.morning,matches,from,Math.min(1440,firstNight));
 const plans=[...morning,...fixed,...night];
 const newItems=plans.map(({spec,start,fixed})=>({
  id:scheduledId(date,spec.key),title:spec.title,area:areaFor(state,spec.area),start,duration:spec.duration,
  fixed:fixed&&start!==null,done:false,priority:"medium",type:"task",origin:"wake-routine-v1",
  detail:start!==null?"":fixed?"O horário fixo já passou ou está ocupado. Esta etapa ficou sem horário.":"Sem horário livre para esta etapa da rotina de hoje."
 }));
 const scheduled=placed(plans),unscheduled=plans.length-scheduled,appliedAt=now.toISOString(),existing=matches.size;
 const wakeRoutine={version:2,appliedAt,createdCount:newItems.length,scheduledCount:scheduled,unscheduledCount:unscheduled,existingCount:existing};
 return {state:{...state,days:{...state.days,[date]:{...original,items:[...items,...newItems],wakeRoutine}}},date,
  alreadyApplied:false,created:newItems.length,scheduled,unscheduled,existing,appliedAt,
  fixedUnavailable,fixedTitle:fixedUnavailable?fixedSpec.title:null};
}
