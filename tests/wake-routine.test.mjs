import test from "node:test";
import assert from "node:assert/strict";
import {applyWakeRoutine as apply,cancelWakeRoutine,validateWakeTemplate,parseWakeTime} from "../public/rotina-ui/wake-routine.mjs";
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
test("click minute remains exact even with seconds",()=>{const r=applyWakeRoutine(base(),now(6,15,37));assert.equal(fresh(r)[0].start,375);});
test("fixed midday remains noon regardless of click and overlap",()=>{
 const after=applyWakeRoutine(base(),now(12,1));assert.equal(key(after,"fixed").start,720);assert.equal(key(after,"fixed").fixed,true);
 const d=iso(now(6)),old=[item("a","Existing X",710,45),item("b","Existing Y",1430,10,true),item("c","Morning",360,60)];
 const r=applyWakeRoutine(withItems(d,old),now(6));
 assert.deepEqual(day(r).items.slice(0,3),old);
 assert.equal(key(r,"fixed").start,720);assert.equal(key(r,"m1").start,360);assert.equal(key(r,"e5").start+20,1440);
 assert.equal(r.scheduled,13);
});
test("night overlaps commitments without moving either one",()=>{
 const d=iso(now(6)),old=[item("busy","Existing gap",1410,5)],r=applyWakeRoutine(withItems(d,old),now(6));
 assert.deepEqual(fresh(r).slice(8).map(t=>t.start),[1390,1395,1405,1415,1420]);assert.deepEqual(day(r).items[0],old[0]);
});
test("manual single matching duplicate title does not suppress both morning and evening steps",()=>{
 const d=iso(now(6)),old=item("manual","Example repeated",1400,5,true),r=applyWakeRoutine(withItems(d,[old]),now(6));
 assert.equal(r.existing,1);assert.equal(r.created,12);assert.deepEqual(day(r).items[0],old);
 assert.ok(key(r,"m5"));assert.equal(key(r,"e4"),undefined);assert.equal(key(r,"e5").start,1420);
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
test("late click retains fixed lunch and night schedule while morning cannot cross midnight",()=>{
 for(const n of [now(21,50),now(23,10),now(23,50),now(23,59,59)]){
  const r=applyWakeRoutine(base(),n);assert.equal(r.created,13);assert.equal(key(r,"fixed").start,720);
  assert.ok(fresh(r).every(t=>t.start===null||t.start>=0&&t.start+t.duration<=1440));
  assert.equal(key(r,"e5").start+20,1440);
 }
 const r=applyWakeRoutine(base(),now(23,59,59));assert.equal(r.scheduled,6);assert.equal(r.unscheduled,7);
});
test("new local day generates a fresh batch; custom configured earlier end no longer shortens nighttime",()=>{
 const a=applyWakeRoutine({...base(),end:1380,categories:[{name:"Generic B",alias:"Alias",hidden:true}]},now(7)),b=applyWakeRoutine(a.state,now(7,0,0,2));
 assert.equal(a.date,"2031-01-01");assert.equal(b.date,"2031-01-02");assert.equal(b.created,13);
 assert.equal(key(a,"e5").start+20,1440);assert.equal(key(a,"m3").area,"Alias");
});
test("fully occupied day generates all exact slots",()=>{
 const d=iso(now(7)),old=item("busy","Existing",420,1020),r=applyWakeRoutine(withItems(d,[old]),now(7));
 assert.equal(r.scheduled,13);assert.equal(r.unscheduled,0);assert.deepEqual(day(r).items[0],old);assert.equal(key(r,"m1").start,420);
});
test("cancel removes only unfinished generated tasks, including moved tasks; reapply retains completed and manual",()=>{
 const d=iso(now(7)),manual=item("manual","Distinct manual",420,10),r=applyWakeRoutine(withItems(d,[manual]),now(7));
 const state=structuredClone(r.state),old=state.days[d].items;
 const completed=old[1];completed.done=true;
 const moved=old.pop();state.days["2031-01-02"]={items:[moved,item("elsewhere","Distinct unrelated",7,10)],questions:[]};
 const inboxTask=old.pop();state.inbox=[{...inboxTask,start:null},item("manual-inbox","manual inbox",null,10)];
 const c=cancelWakeRoutine(state,d);assert.equal(c.removed,12);assert.equal(c.preservedCompleted,1);assert.equal(c.cancelled,true);
 assert.equal(c.state.days[d].wakeRoutine,undefined);assert.deepEqual(c.state.days[d].items,[manual,completed]);
 assert.equal(c.state.days["2031-01-02"].items.length,1);assert.equal(c.state.inbox.length,1);
 assert.equal(cancelWakeRoutine(c.state,d).cancelled,false);
 const again=applyWakeRoutine(c.state,now(8));assert.equal(again.created,12);assert.equal(again.existing,1);assert.equal(again.state.days[d].items.filter(t=>t.done).length,1);assert.equal(key(again,"m2").start,490);
 assert.ok(again.state.days[d].items.every(t=>t.id));
});
test("private configuration malformed or absent fails closed",()=>{
 assert.equal(validateWakeTemplate(null),false);assert.throws(()=>apply(base(),null,now(6)),/indisponível/);assert.equal(validateWakeTemplate({...template,morning:template.morning.slice(1)}),false);
 assert.equal(validateWakeTemplate({...template,fixed:{...fixed,start:1439}}),false);
});

test("manual wake time controls morning independently of the actual confirmation time",()=>{
 const t=now(14,8),r=apply(base(),template,t,"06:37");
 assert.equal(key(r,"m1").start,397);
 assert.equal(key(r,"m2").start,407);
 assert.equal(key(r,"fixed").start,720);
 assert.equal(key(r,"e5").start+key(r,"e5").duration,1440);
 assert.equal(r.date,iso(t));
 assert.equal(r.appliedAt,t.toISOString());
 assert.equal(apply(r.state,template,t,"08:30").alreadyApplied,true);
});
test("manual wake time is validated strictly, including midnight",()=>{
 assert.equal(parseWakeTime("00:00"),0);
 assert.equal(parseWakeTime("23:59"),1439);
 for(const value of ["", "6:30", "24:00","07:60","07:00:00",null,123]){
  assert.equal(parseWakeTime(value),null);
  assert.throws(()=>apply(base(),template,now(13),value),/despertar inválido/);
 }
 assert.equal(key(apply(base(),template,now(13),"00:00"),"m1").start,0);
});
