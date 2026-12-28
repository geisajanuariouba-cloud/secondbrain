import test from "node:test";
import assert from "node:assert/strict";
import {applyWakeRoutine as apply,validateWakeTemplate} from "../public/rotina-ui/wake-routine.mjs";
// Synthetic template only. Real titles are never committed to the public repo.
const morningRoutine=[10,10,25,20,30,30].map((duration,i)=>({key:"m"+(i+1),title:"Etapa manhã "+(i+1),area:i===2?"Self care":"Pessoal",duration}));
const eveningRoutine=[5,10,10,20].map((duration,i)=>({key:"e"+(i+1),title:"Etapa noite "+(i+1),area:"Pessoal",duration}));
const template={morning:morningRoutine,evening:eveningRoutine};
const applyWakeRoutine=(state,now)=>apply(state,template,now);
import {iso,overlaps} from "../public/rotina-ui/model.mjs";
const now=(h,m=0,s=0,day=27)=>new Date(2026,11,day,h,m,s);
const base=()=>({end:1320,dur:30,days:{},inbox:[],sound:false});
const item=(id,title,start,duration,done=false)=>({id,title,start,duration,area:"Pessoal",fixed:true,done});
const withItems=(date,items)=>({...base(),days:{[date]:{items,questions:[]}}});
const day=(r)=>r.state.days[r.date];
const fresh=(r)=>day(r).items.filter(x=>x.origin==="wake-routine-v1");

test("click creates exact ten ordered tasks and aligns night with configured end",()=>{
 const r=applyWakeRoutine(base(),now(6,15));
 assert.equal(r.created,10);assert.equal(r.scheduled,10);
 assert.deepEqual(fresh(r).map(t=>t.title),[...morningRoutine,...eveningRoutine].map(s=>s.title));
 const list=fresh(r);
 assert.deepEqual(list.slice(0,6).map(t=>t.start),[375,385,395,420,440,470]);
 assert.deepEqual(list.slice(6).map(t=>t.start),[1275,1280,1290,1300]);
 assert.ok(list.every(t=>!t.done&&!t.fixed));assert.equal(list[9].start+list[9].duration,1320);
});
test("rounded-up minute ensures no block starts before actual click",()=>{
 const r=applyWakeRoutine(base(),now(6,15,37));assert.equal(fresh(r)[0].start,376);
});
test("existing appointments and completed tasks remain unchanged; no overlap",()=>{
 const d=iso(now(6)),old=[item("a","Consulta",375,60),item("b","Aula",1280,20,true)],state=withItems(d,old);
 const snapshot=structuredClone(state),r=applyWakeRoutine(state,now(6));
 assert.deepEqual(state,snapshot);assert.deepEqual(day(r).items.slice(0,2),old);
 const list=day(r).items.filter(t=>t.start!==null);
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)assert.equal(overlaps(list[i],list[j]),false);
 assert.ok(fresh(r).every(t=>t.start===null||t.start>=360));
});
test("idempotent after reload, moving and deleting generated tasks on same day",()=>{
 const r=applyWakeRoutine(base(),now(7));let copied=JSON.parse(JSON.stringify(r.state));
 const item= copied.days[r.date].items.pop();copied.days["2026-12-28"]={items:[item],questions:[]};copied.days[r.date].items.splice(0,1);
 const s=applyWakeRoutine(copied,now(9));assert.equal(s.alreadyApplied,true);assert.equal(s.created,0);assert.equal(s.state,copied);
 const next=applyWakeRoutine(copied,now(8,0,0,28));assert.equal(next.created,9);assert.equal(next.state.days["2026-12-28"].items.length,10);
});
test("same-day matching manual tasks are preserved, not cloned or reopened",()=>{
 const d=iso(now(6)),state=withItems(d,[item("manual","Etapa manhã 1",350,10,true)]);
 const r=applyWakeRoutine(state,now(6));assert.equal(r.existing,1);assert.equal(r.created,9);
 assert.equal(day(r).items[0].done,true);assert.equal(day(r).items.filter(t=>t.title==="Etapa manhã 1").length,1);
});
test("late click never assigns past times and leaves morning steps without room",()=>{
 const r=applyWakeRoutine(base(),now(21,50));assert.equal(r.created,10);
 assert.ok(r.unscheduled>0);assert.ok(fresh(r).every(t=>t.start===null||t.start>=1310));
 assert.ok(fresh(r).every(t=>t.start===null||t.start+t.duration<=1440));
});
test("after configured end, still use remaining today and keep excess unscheduled",()=>{
 const r=applyWakeRoutine(base(),now(23,50));
 assert.ok(fresh(r).every(t=>t.start===null||t.start>=1430));assert.equal(r.created,10);assert.ok(r.unscheduled>=9);
});
test("click just before midnight creates no invalid cross-midnight times",()=>{
 const r=applyWakeRoutine(base(),now(23,59,59));assert.equal(r.scheduled,0);assert.equal(r.unscheduled,10);
});
test("local date is recomputed on each click and restarts next day",()=>{
 const a=applyWakeRoutine(base(),now(7,0,0,27)),b=applyWakeRoutine(a.state,now(7,0,0,28));
 assert.equal(a.date,"2026-12-27");assert.equal(b.date,"2026-12-28");assert.equal(b.created,10);
});
test("custom end and aliases are honored",()=>{
 const r=applyWakeRoutine({...base(),end:1380,categories:[{name:"Self care",alias:"Cuidados",hidden:true}]},now(9));
 assert.equal(fresh(r).at(-1).start+fresh(r).at(-1).duration,1380);
 assert.equal(fresh(r)[2].area,"Cuidados");
});
test("fully occupied day keeps tasks available without shifting schedule",()=>{
 const d=iso(now(7)),old=item("busy","Dia inteiro",420,1020),r=applyWakeRoutine(withItems(d,[old]),now(7));
 assert.equal(r.scheduled,0);assert.equal(r.unscheduled,10);assert.deepEqual(day(r).items[0],old);
});
test("if an earlier step does not fit, subsequent steps do not leapfrog it",()=>{
 const d=iso(now(6)),r=applyWakeRoutine(withItems(d,[item("a","Compromisso longo",365,900)]),now(6));
 const morning=fresh(r).filter(t=>morningRoutine.some(s=>s.title===t.title));
 const firstUnscheduled=morning.findIndex(t=>t.start===null);assert.ok(firstUnscheduled>=0);assert.ok(morning.slice(firstUnscheduled).every(t=>t.start===null));
});

test("missing or malformed private template cannot create any tasks",()=>{assert.equal(validateWakeTemplate(null),false);assert.throws(()=>apply(base(),null,now(6)),/indisponível/);assert.equal(validateWakeTemplate({...template,morning:template.morning.slice(1)}),false);});
