import test from "node:test";
import assert from "node:assert/strict";
import {relocateOverdue,relocationMatches,relocationToast} from "../public/rotina-ui/model.mjs";
const item=(id,start,done=false,extra={})=>({id,title:"Tarefa "+id,area:"Pessoal",start,duration:30,fixed:true,done,detail:"Nota",priority:"high",due:"2027-01-02",...extra});
const day=items=>({items,questions:[{id:"question"}],marker:"keep"});
const state=()=>({end:1320,dur:30,sound:false,inbox:[item("inbox",null,false,{fixed:false})],days:{
  "2026-12-28":day([item("open",600,false,{manualSlot:true,type:"call",callPerson:"Teste",callContact:"https://example.test/",steps:["a"]}),item("done",720,true),item("loose",null,false,{fixed:false})]),
  "2026-12-29":day([item("midnight",0)]),
  "2026-12-30":day([item("selected",300),item("selected-2",900)]),
  "2026-12-31":day([item("future",440)]),
}});
test("relocates only scheduled, unfinished tasks strictly before the selected day",()=>{
 const input=state(),snapshot=structuredClone(input),r=relocateOverdue(input,"2026-12-30");
 assert.equal(r.count,2);assert.deepEqual(r.moved,[{id:"open",date:"2026-12-28",start:600},{id:"midnight",date:"2026-12-29",start:0}]);
 assert.deepEqual(input,snapshot);
 for(const id of ["2026-12-30","2026-12-31"])assert.deepEqual(r.state.days[id],input.days[id]);
 assert.deepEqual(r.state.inbox,input.inbox);
 assert.deepEqual(r.state.days["2026-12-28"].items.slice(1),input.days["2026-12-28"].items.slice(1));
 assert.deepEqual(r.state.days["2026-12-28"].questions,input.days["2026-12-28"].questions);
 assert.equal(r.state.days["2026-12-28"].marker,"keep");
});
test("preserves identity, history, content, priority, date, due and completion status",()=>{
 const input=state(),r=relocateOverdue(input,"2026-12-30"),old=input.days["2026-12-28"].items[0];
 const expected={...old,start:null,fixed:false,lastSlot:{date:"2026-12-28",start:600}};delete expected.manualSlot;
 assert.deepEqual(r.state.days["2026-12-28"].items[0],expected);
 assert.equal(r.state.days["2026-12-29"].items[0].done,false);
 assert.equal(relocationMatches(r.state,r),true);assert.equal(relocationMatches(input,r),false);
});
test("repeated click is zero, with no state mutation or duplicate entries",()=>{
 const first=relocateOverdue(state(),"2026-12-30"),second=relocateOverdue(first.state,"2026-12-30");
 assert.equal(second.count,0);assert.equal(second.state,first.state);
 assert.equal(relocateOverdue(state(),"2026-12-28").count,0);
});
test("cutoff is selected calendar day, not actual current day; respects year rollover",()=>{
 const input=state();input.days["2027-01-01"]=day([item("new-year",1)]);
 assert.equal(relocateOverdue(input,"2027-01-01",new Date(2027,0,2)).count,5);
 assert.equal(relocateOverdue(input,"2026-12-29").count,1);
 assert.throws(()=>relocateOverdue(input,"2026-02-30"),/Data selecionada inválida/);
});
test("confirmation does not claim a move if a changed snapshot no longer has the unscheduled task",()=>{
 const r=relocateOverdue(state(),"2026-12-30"),altered=structuredClone(r.state);
 altered.days["2026-12-28"].items[0].start=800;
 assert.equal(relocationMatches(altered,r),false);
 assert.equal(relocationToast(0),"0 tarefas foram realocadas");
 assert.equal(relocationToast(1),"1 tarefa foi realocada");
 assert.equal(relocationToast(2),"2 tarefas foram realocadas");
});

test("today includes tasks whose start has passed, including manually scheduled, but not future, done or unscheduled",()=>{
 const input=state(),now=new Date(2026,11,30,11,40);
 input.days["2026-12-30"].items.push(item("manual",690,false,{manualSlot:true}),item("equal",700),item("done-today",600,true),item("loose-today",null));
 const r=relocateOverdue(input,"2026-12-30",now);
 assert.deepEqual(r.moved.map(x=>x.id),["open","midnight","selected","manual"]);
 assert.equal(relocationMatches(r.state,r),true);
 assert.equal(relocateOverdue(r.state,"2026-12-30",now).count,0);
 assert.deepEqual(r.state.days["2026-12-31"],input.days["2026-12-31"]);
});
test("future selected date cannot move tasks scheduled for the future",()=>{
 const r=relocateOverdue(state(),"2026-12-31",new Date(2026,11,30,11,40));
 assert.deepEqual(r.moved.map(x=>x.id),["open","midnight","selected"]);
});
