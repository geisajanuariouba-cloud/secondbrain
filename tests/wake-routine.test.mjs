import test from "node:test";
import assert from "node:assert/strict";
import {applyWakeRoutine as apply,validateWakeTemplate} from "../public/rotina-ui/wake-routine.mjs";
import {iso,overlaps} from "../public/rotina-ui/model.mjs";
// Entirely synthetic configuration; titles and timing illustrate generic slots.
const morningRoutine=[10,10,25,20,5,30,30].map((duration,i)=>({key:"m"+(i+1),title:i===4?"Example repeated":"Example A"+i,area:i===2?"Generic B":"Generic A",duration}));
const eveningRoutine=[5,10,10,5,20].map((duration,i)=>({key:"e"+(i+1),title:i===3?"Example repeated":"Example B"+i,area:"Generic A",duration}));
const fixed={key:"fixed",title:"Example fixed",area:"Generic A",duration:30,start:720};
const template={version:2,morning:morningRoutine,fixed,evening:eveningRoutine};
const applyWakeRoutine=(state,now)=>apply(state,template,now);
const now=(h,m=0,s=0,day=1)=>new Date(2031,0,day,h,m,s);
const base=()=>({end:1320,dur:30,days:{},inbox:[],sound:false});
const item=(id,title,start,duration,done=false)=>({id,title,start,duration,area:"Generic A",fixed:true,done});
const withItems=(date,items)=>({...base(),days:{[date]:{items,questions:[]}}});
const day=r=>r.state.days[r.date];
const fresh=r=>day(r).items.filter(x=>x.origin==="wake-routine-v1");
const key=(r,k)=>fresh(r).find(x=>x.id.endsWith(":"+k));
const assertNoOverlap=list=>{const scheduled=list.filter(x=>x.start!==null);for(let i=0;i<scheduled.length;i++)for(let j=i+1;j<scheduled.length;j++)assert.equal(overlaps(scheduled[i],scheduled[j]),false);};

test("creates thirteen distinct steps, generic insert after fourth, fixed midday, midnight end",()=>{
 const r=applyWakeRoutine(base(),now(6,15));assert.equal(r.created,13);assert.equal(r.scheduled,13);
 assert.deepEqual(fresh(r).map(t=>t.title),[...morningRoutine,fixed,...eveningRoutine].map(s=>s.title));
 assert.deepEqual(fresh(r).slice(0,7).map(t=>t.start),[375,385,395,420,440,445,475]);
 assert.equal(key(r,"fixed").start,720);assert.equal(key(r,"fixed").fixed,true);
 assert.deepEqual(fresh(r).slice(8).map(t=>t.start),[1390,1395,1405,1415,1420]);
 assert.equal(key(r,"e5").start+key(r,"e5").duration,1440);
 assert.ok(fresh(r).every(t=>!t.done));assertNoOverlap(fresh(r));assert.equal(day(r).wakeRoutine.version,2);
});
test("rounded-up minutes never schedule retroactively",()=>{const r=applyWakeRoutine(base(),now(6,15,37));assert.equal(fresh(r)[0].start,376);});
test("fixed block at exact boundary; after boundary leave it unscheduled with clear reason",()=>{
 const at=applyWakeRoutine(base(),now(12,0));assert.equal(key(at,"fixed").start,720);
 const after=applyWakeRoutine(base(),now(12,0,1));assert.equal(key(after,"fixed").start,null);assert.equal(key(after,"fixed").fixed,false);assert.equal(after.fixedUnavailable,true);assert.ok(key(after,"fixed").detail.includes("já passou"));
 assert.ok(fresh(after).every(t=>t.start===null||t.start>=721));
});
test("fixed conflict preserves appointments; no moving or implicit rescheduling",()=>{
 const d=iso(now(6)),old=[item("a","Existing X",710,45),item("b","Existing Y",1430,10,true)],state=withItems(d,old);
 const snapshot=structuredClone(state),r=applyWakeRoutine(state,now(6));assert.deepEqual(state,snapshot);assert.deepEqual(day(r).items.slice(0,2),old);
 assert.equal(key(r,"fixed").start,null);assert.equal(r.fixedUnavailable,true);assert.equal(key(r,"e5").start+20,1430);assertNoOverlap(day(r).items);
});
test("night uses latest distinct gaps rather than shifting the whole sequence earlier unnecessarily",()=>{
 const d=iso(now(6)),old=[item("busy","Existing gap",1410,5)],r=applyWakeRoutine(withItems(d,old),now(6));
 assert.equal(key(r,"e5").start+20,1440);assert.ok(fresh(r).slice(8).every((t,i,a)=>i===0||a[i-1].start+a[i-1].duration<=t.start));assertNoOverlap(day(r).items);
 assert.deepEqual(day(r).items[0],old[0]);
});
test("manual single matching duplicate title does not suppress both morning and evening steps",()=>{
 const d=iso(now(6)),old=item("manual","Example repeated",1400,5,true),r=applyWakeRoutine(withItems(d,[old]),now(6));
 assert.equal(r.existing,1);assert.equal(r.created,12);assert.deepEqual(day(r).items[0],old);
 assert.ok(key(r,"m5"));assert.equal(key(r,"e4"),undefined);assert.ok(key(r,"e5").start>=1405);assertNoOverlap(day(r).items);
});
test("manual existing task date/time and completion remain unchanged and earlier sequence respects anchor",()=>{
 const d=iso(now(6)),old=item("manual","Example A1",370,10,true),r=applyWakeRoutine(withItems(d,[old]),now(6));
 assert.equal(r.existing,1);assert.deepEqual(day(r).items[0],old);assert.equal(key(r,"m1").start,360);
});
test("v2 idempotent after reload, movement and deletion; historic v1 same day also no-op",()=>{
 const r=applyWakeRoutine(base(),now(7)),copy=JSON.parse(JSON.stringify(r.state));
 const x=copy.days[r.date].items.pop();copy.days["2031-01-02"]={items:[x],questions:[]};copy.days[r.date].items.splice(0,1);
 const s=applyWakeRoutine(copy,now(9));assert.equal(s.alreadyApplied,true);assert.equal(s.state,copy);
 copy.days[r.date].wakeRoutine={version:1,appliedAt:r.appliedAt,createdCount:10,scheduledCount:10,unscheduledCount:0,existingCount:0};
 assert.equal(applyWakeRoutine(copy,now(9)).state,copy);
 const next=applyWakeRoutine(copy,now(8,0,0,2));assert.equal(next.created,12);assert.equal(next.state.days["2031-01-02"].items.length,13);
});
test("late click cannot cross midnight or create slots in past; retains useful remaining steps",()=>{
 for(const n of [now(21,50),now(23,10),now(23,50),now(23,59,59)]){
  const r=applyWakeRoutine(base(),n);assert.equal(r.created,13);
  const from=n.getHours()*60+n.getMinutes()+Number(n.getSeconds()>0);
  assert.ok(fresh(r).every(t=>t.start===null||t.start>=from&&t.start+t.duration<=1440));assertNoOverlap(fresh(r));assert.equal(key(r,"fixed").start,null);
 }
 const r=applyWakeRoutine(base(),now(23,59,59));assert.equal(r.scheduled,0);assert.equal(r.unscheduled,13);
});
test("new local day generates a fresh batch; custom configured earlier end no longer shortens nighttime",()=>{
 const a=applyWakeRoutine({...base(),end:1380,categories:[{name:"Generic B",alias:"Alias",hidden:true}]},now(7)),b=applyWakeRoutine(a.state,now(7,0,0,2));
 assert.equal(a.date,"2031-01-01");assert.equal(b.date,"2031-01-02");assert.equal(b.created,13);
 assert.equal(key(a,"e5").start+20,1440);assert.equal(key(a,"m3").area,"Alias");
});
test("fully occupied day keeps every new task without time, never moves existing appointment",()=>{
 const d=iso(now(7)),old=item("busy","Existing",420,1020),r=applyWakeRoutine(withItems(d,[old]),now(7));assert.equal(r.scheduled,0);assert.equal(r.unscheduled,13);assert.deepEqual(day(r).items[0],old);
});
test("earlier morning step with no sufficient gap prevents leapfrogging",()=>{
 const d=iso(now(6)),r=applyWakeRoutine(withItems(d,[item("a","Existing",365,1020)]),now(6));
 const morning=morningRoutine.map(s=>key(r,s.key)),i=morning.findIndex(t=>t.start===null);assert.ok(i>=0);assert.ok(morning.slice(i).every(t=>t.start===null));
});
test("private configuration malformed or absent fails closed",()=>{
 assert.equal(validateWakeTemplate(null),false);assert.throws(()=>apply(base(),null,now(6)),/indisponível/);assert.equal(validateWakeTemplate({...template,morning:template.morning.slice(1)}),false);
 assert.equal(validateWakeTemplate({...template,fixed:{...fixed,start:1439}}),false);
});
