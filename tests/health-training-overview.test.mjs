import test from "node:test";
import assert from "node:assert/strict";
import {summarizeWorkoutOverview} from "../src/lib/health-training-overview.ts";
import {CATALOG} from "../src/lib/health-training.ts";
test("overview includes exact measured dates; a partial camera repetition is not a completed set",()=>{
 const manual=[{date:"2027-01-02",durationSeconds:120,exercises:[{name:"Agachamento livre",muscle:[],sets:[{completed:true,reps:6},{completed:false,reps:3}]}]},{date:"2026-12-20",durationSeconds:10000,exercises:[{name:"Agachamento livre",muscle:[],sets:[{completed:true,reps:80}]}]}];
 const coach=[{date:"2027-01-02",exercise:"Agachamento livre",sets:[{completed:false,reps:4}]},{date:"2027-01-03",exercise:"Agachamento livre",sets:[{completed:true,reps:99}]}];
 const legacy=[{date:"2027-01-02"},{date:"2027-01-01"}];
 const s=summarizeWorkoutOverview("2027-01-02",7,manual,coach,legacy,CATALOG);
 assert.equal(s.days.length,7);assert.equal(s.activeDays,2);assert.equal(s.sets,1);assert.equal(s.reps,10);assert.equal(s.minutes,2);
 assert.equal(s.groups.find(x=>x[0]==="Quadríceps")[1],1);
});
test("empty overview has zero counts and no fabricated groups",()=>{
 const s=summarizeWorkoutOverview("2027-01-02",30,[],[],[],CATALOG);
 assert.equal(s.activeDays,0);assert.equal(s.minutes,0);assert.equal(s.sets,0);assert.deepEqual(s.groups,[]);
});
