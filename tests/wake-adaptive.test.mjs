import test from "node:test";
import assert from "node:assert/strict";
import {adaptivePlan,validateAdaptiveConfig} from "../public/rotina-ui/wake-adaptive.mjs";
import {applyWakeRoutine,cancelWakeRoutine,validateWakeTemplate} from "../public/rotina-ui/wake-routine.mjs";
import {wakeTemplateFor,validWakeRoutine} from "../src/lib/wake-routine-template.ts";
const spec=(key,duration=10)=>({key,title:"Generic "+key,area:"General",duration});
const original={morning:[10,10,25,20,30,30].map((n,i)=>spec("m"+i,n)),evening:[5,10,10,20].map((n,i)=>spec("e"+i,n))};
const addon={version:2,morning:{afterIndex:3,task:spec("brush",5)},fixed:{start:720,task:spec("fixed",30)},evening:{afterIndex:2,task:spec("brush-night",5)}};
const a={version:3,coffeeIndex:3,brushIndex:4,coffeeTitle:"Generic initial drink",coffeeDuration:8,breakfast:spec("breakfast",20),morningSnack:spec("fruit",10),afternoonSnack:spec("snack",15),dinner:spec("dinner",25),eveningSnack:spec("supper",10),
 timing:{breakfastDelay:60,breakfastLatest:540,fruitLatest:600,mealInterval:180,snackMinGap:30,latestMealEnd:1410,lunch:{early:675,normal:720,late:780},lateWakeDelay:{early:60,normal:90,late:120}},
 water:{title:"Generic hydration",area:"General",duration:2,minGap:60,cutoff:1410,portions:[400,200,250,150,250,150,100],offsets:[0,120,250,380,520,680,840]}};
const owner="qa-owner";
const template=wakeTemplateFor(owner,JSON.stringify({ownerId:owner,template:original}),JSON.stringify(addon),JSON.stringify({morningFirstTitle:"Edited first generic"}),JSON.stringify(a));
const now=new Date(2031,0,1,20,0,0);
const base=()=>({end:1320,dur:30,days:{},inbox:[],sound:false});
const key=(p,k)=>p.plans.find(x=>x.spec.key===k);
test("v3 only reaches the configured owner; no private identity or extra config is returned",()=>{
 assert.equal(template.version,3);assert.equal(template.morning[0].title,"Edited first generic");assert.equal(validateWakeTemplate(template),true);
 assert.equal(wakeTemplateFor("other",JSON.stringify({ownerId:owner,template:original}),JSON.stringify(addon),undefined,JSON.stringify(a)),null);
 assert.ok(!JSON.stringify(template).includes(owner));
 for(const malformed of [{...a,coffeeIndex:0},{...a,water:{...a.water,offsets:[0]}},{...a,dinner:spec("m0")}]){
  assert.equal(wakeTemplateFor(owner,JSON.stringify({ownerId:owner,template:original}),JSON.stringify(addon),undefined,JSON.stringify(malformed)).version,2);
 }
});
test("breakfast boundary, morning fruit, exact wake, lunch choice, and 4-hour meals without evening snack",()=>{
 for(const [choice,lunch] of Object.entries(a.timing.lunch)){
  const p=adaptivePlan(template,480,choice);
  assert.equal(p.hasBreakfast,true);assert.equal(key(p,"breakfast").start,540);assert.equal(key(p,"fruit").start,600);
  assert.equal(p.lunchAt,lunch);assert.equal(key(p,"snack").start,lunch+240);assert.equal(key(p,"dinner").start,lunch+480);assert.equal(key(p,"supper"),undefined);
  assert.equal(key(p,"m0").start,480);assert.equal(key(p,"brush").start,560);
 }
 const p=adaptivePlan(template,481,"normal");assert.equal(p.hasBreakfast,false);assert.equal(key(p,"breakfast"),undefined);assert.equal(key(p,"fruit"),undefined);assert.equal(p.lunchAt,571);
 for(const [choice,delta] of Object.entries(a.timing.lateWakeDelay)){const p=adaptivePlan(template,610,choice);assert.equal(p.lunchAt,610+delta);assert.equal(key(p,"brush").start,610+10+8);}
});
test("hydration planned portions are exact, no compression below minimum, no past-midnight tasks",()=>{
 for(let from=0;from<1440;from++){
  const p=adaptivePlan(template,from,"normal");
  const hydration=p.plans.filter(x=>x.phase==="water"),scheduled=hydration.filter(x=>x.start!==null);
  assert.equal(hydration.length,a.water.portions.length);assert.equal(p.waterTotal,a.water.portions.reduce((x,y)=>x+y,0));
  if(from+2<=1440&&from<=a.water.cutoff)assert.equal(scheduled[0].start,from);
  if(from+840<=a.water.cutoff)assert.equal(scheduled.at(-1).start,from+840);
  assert.ok(p.plans.every(x=>x.start===null||x.start>=from&&x.start+x.spec.duration<=1440));
  assert.ok(scheduled.every((x,i)=>i===0||x.start-scheduled[i-1].start>=a.water.minGap));
 }
 const late=adaptivePlan(template,1230,"normal");assert.ok(late.waterScheduled<late.waterTotal);assert.ok(late.plans.some(p=>p.phase==="water"&&p.start===null));
});
test("saved markers support dynamic counts and historic versions; cancellation is non-destructive",()=>{
 const date="2031-01-01",manual={id:"manual",title:"Other task",area:"General",start:360,duration:120,fixed:true,done:false};
 const initial={...base(),days:{[date]:{items:[manual],questions:[]}}};
 const r=applyWakeRoutine(initial,template,now,"06:00","early");const marker=r.state.days[date].wakeRoutine;
 assert.equal(marker.version,3);assert.equal(validWakeRoutine(marker),true);assert.equal(marker.createdCount+marker.existingCount,marker.plannedCount);
 assert.equal(validWakeRoutine({...marker,plannedCount:marker.plannedCount+1}),false);
 assert.equal(validWakeRoutine({...marker,lunchChoice:"other"}),false);
 assert.deepEqual(r.state.days[date].items[0],manual);
 const applied=applyWakeRoutine(r.state,template,now,"09:00","late");assert.equal(applied.state,r.state);assert.equal(applied.alreadyApplied,true);
 const done=r.state.days[date].items.find(x=>x.id.endsWith(":water-1"));done.done=true;
 const cancelled=cancelWakeRoutine(r.state,date);assert.equal(cancelled.preservedCompleted,1);assert.deepEqual(cancelled.state.days[date].items,[manual,done]);
 const reapply=applyWakeRoutine(cancelled.state,template,now,"07:30","normal");assert.equal(reapply.existing,1);assert.equal(reapply.state.days[date].items.filter(x=>x.id===done.id).length,1);
});

test("after-lunch schedule preserves morning and hydration, with no next-day meals",()=>{
 for(const choice of ["early","normal","late"]){
  const p=adaptivePlan(template,360,choice);
  assert.equal(key(p,"fruit").start,600);
  assert.equal(key(p,"snack").start,p.lunchAt+240);
  assert.equal(key(p,"dinner").start,p.lunchAt+480);
  assert.equal(key(p,"supper"),undefined);
  assert.equal(p.waterScheduled,p.waterTotal);
 }
 const late=adaptivePlan(template,17*60,"normal");
 assert.equal(key(late,"snack").start,22*60+30);
 assert.equal(key(late,"dinner"),undefined);
 assert.equal(key(late,"supper"),undefined);
});
