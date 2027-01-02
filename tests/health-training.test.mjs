import test from "node:test";
import assert from "node:assert/strict";
import {DEFAULT_PLANS,CATALOG,movePlanExercise,replacePlanExercise,recordTrainingSet,trainingTotals,upsertTrainingSession,hasCompletedSets} from "../src/lib/health-training.ts";
const session={id:"test-id",date:"2027-01-01",category:"A",startedAt:1,finished:false,durationSeconds:0,exercises:[{name:"Agachamento livre",muscle:["Quadríceps","Glúteos"],sets:[],target:{sets:4,reps:12,rest:60}}]};
test("preserves base fitness plan exercises and adds optional catalog entries",()=>{
 assert.equal(DEFAULT_PLANS.find(x=>x.id==="A").exercises.length,3);
 assert.equal(CATALOG.length,13);
 assert.equal(DEFAULT_PLANS.find(x=>x.id==="B").exercises[0].name,"Puxada frontal");
});
test("reorders, swaps, and blocks duplicate exercises without changing source",()=>{
 const p=DEFAULT_PLANS.find(x=>x.id==="A"), moved=movePlanExercise(p,0,2);
 assert.equal(moved.exercises[2].name,p.exercises[0].name);
 assert.equal(p.exercises[0].name,"Agachamento livre");
 assert.equal(replacePlanExercise(p,0,p.exercises[1].name),p);
 assert.equal(replacePlanExercise(p,0,"Afundo").exercises[0].name,"Afundo");
 assert.equal(movePlanExercise(p,-1,2),p);
});
test("saves exact actual sets and rejects duplicate or invalid entries",()=>{
 const a=recordTrainingSet(session,"Agachamento livre",{number:1,reps:8,loadKg:null,completed:true},32);
 assert.equal(a.exercises[0].sets.length,1);assert.equal(a.durationSeconds,32);assert.equal(a.exercises[0].sets[0].reps,8);
 assert.equal(recordTrainingSet(a,"Agachamento livre",{number:1,reps:999,loadKg:2,completed:true},45),a);
 assert.equal(recordTrainingSet(a,"Agachamento livre",{number:2,reps:0,loadKg:2,completed:true},45),a);
 assert.equal(recordTrainingSet(a,"Agachamento livre",{number:2,reps:2,loadKg:-3,completed:true},45),a);
 assert.equal(recordTrainingSet(a,"Agachamento livre",{number:2,reps:2,loadKg:NaN,completed:true},45),a);
 assert.equal(recordTrainingSet(a,"Agachamento livre",{number:2,reps:2,loadKg:3,completed:false},45),a);
});
test("only confirmed sets count; unknown load does not become inferred weight",()=>{
 const a=recordTrainingSet(session,"Agachamento livre",{number:1,reps:8,loadKg:null,completed:true},32);
 const b=recordTrainingSet(a,"Agachamento livre",{number:2,reps:5,loadKg:10,completed:true},52);
 const partial={...b,exercises:[{...b.exercises[0],sets:[...b.exercises[0].sets,{number:3,reps:10,loadKg:99,completed:false}]}]};
 assert.deepEqual(trainingTotals([partial]),{sets:2,reps:13,loadVolume:50,loadKnown:1,durationSeconds:52,workouts:0});
 const finished={...partial,finished:true};assert.equal(trainingTotals([finished]).workouts,1);assert.ok(hasCompletedSets(finished));assert.ok(!hasCompletedSets(session));assert.equal(upsertTrainingSession([a],finished).length,1);
});
