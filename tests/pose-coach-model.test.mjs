import test from "node:test";
import assert from "node:assert/strict";
import {COACH_PROFILES,advanceRep,freshRepState,setResult,upsertSession,observePose,angle} from "../src/app/academia/pose-coach-model.ts";
const squat=COACH_PROFILES.find(p=>p.kind==="squat");
function run(values,profile=squat,step=100,state=freshRepState()){
 let counts=0,now=100;
 for(const value of values){const r=advanceRep(state,value===null?null:{value},profile,now);state=r.state;counts+=Number(r.counted);now+=step;}
 return {state,counts};
}
test("requires stable start, stable end and full return; one movement counts once",()=>{
 const r=run([170,170,170,150,125,105,105,120,145,165,165,165,165]);
 assert.equal(r.counts,1);
 assert.equal(r.state.reps,1);
});
test("partial motion, transient extreme and starting in the middle do not count",()=>{
 assert.equal(run([170,170,150,125,128,150,165,165]).counts,0);
 assert.equal(run([170,170,145,105,125,130,165,165]).counts,0);
 assert.equal(run([105,105,120,145,170,170,170]).counts,0);
});
test("tracking interruption resets the partial repetition but preserves count",()=>{
 const seq=[170,170,150,105,105,null,null,null,null,null,null,170,170,170];
 assert.equal(run(seq).counts,0);
 const r=run([...seq,150,130,105,105,120,145,170,170]);
 assert.equal(r.counts,1);
});
test("ascending profiles like machine extension count a full controlled cycle",()=>{
 const extension=COACH_PROFILES.find(p=>p.kind==="extension");
 assert.equal(run([90,90,115,125,150,150,135,120,95,95],extension).counts,1);
});
test("missing/low confidence landmarks never produce a measurement",()=>{
 const points=Array.from({length:33},()=>({x:.5,y:.5,visibility:.2}));
 assert.equal(observePose("squat",points,[]),null);
 assert.equal(observePose("jack",points,[]),null);
 assert.equal(angle({x:0,y:0},{x:1,y:0},{x:1,y:1}),90);
});
test("series save exact observed repetitions, duplicate completion is ignored",()=>{
 const base={id:"test",date:"2027-01-01",exercise:"Agachamento livre",category:"A",targets:{sets:2,reps:4},sets:[],finished:false};
 const a=setResult(base,1,4);assert.deepEqual(a.sets,[{number:1,reps:4,completed:true}]);assert.equal(a.finished,false);
 const b=setResult(a,1,999);assert.deepEqual(b,a);
 const c=setResult(b,2,3,true);assert.equal(c.finished,true);assert.deepEqual(c.sets[1],{number:2,reps:3,completed:false});
 assert.equal(upsertSession([a],c).length,1);
 const d=setResult(b,2,4);assert.equal(d.finished,true);assert.equal(d.sets.length,2);
});
