import test from "node:test";
import assert from "node:assert/strict";
import {wakeTemplateFor,validWakeRoutine} from "../src/lib/wake-routine-template.ts";
const ownerId="qa-owner",other="qa-other";
const spec=(key,title=key,duration=10)=>({key,title,area:"Generic",duration});
const template={morning:Array.from({length:6},(_,i)=>spec("m"+i)),evening:Array.from({length:4},(_,i)=>spec("e"+i))};
const addon={version:2,morning:{afterIndex:3,task:spec("a","Example repeated")},fixed:{start:720,task:spec("fixed")},evening:{afterIndex:2,task:spec("b","Example repeated")}};
const raw=JSON.stringify({ownerId,template,unrelated:"never forward"}),addRaw=JSON.stringify(addon);
const expected={version:2,morning:[...template.morning.slice(0,4),addon.morning.task,...template.morning.slice(4)],fixed:{...addon.fixed.task,start:720},evening:[...template.evening.slice(0,3),addon.evening.task,...template.evening.slice(3)]};
test("only exact configured owner gets merged private template, with both distinct keys",()=>{
 assert.deepEqual(wakeTemplateFor(ownerId,raw,addRaw),expected);assert.equal(wakeTemplateFor(other,raw,addRaw),null);assert.equal(wakeTemplateFor("",raw,addRaw),null);
});
test("no owner identity or unrelated config appears in serialized response",()=>{
 const r=wakeTemplateFor(ownerId,raw,addRaw);assert.deepEqual(Object.keys(r),["version","morning","fixed","evening"]);assert.ok(!JSON.stringify(r).includes("qa-owner"));assert.ok(!JSON.stringify(r).includes("never forward"));
});
test("missing, malformed, duplicate-key, bad position and invalid duration configs fail closed",()=>{
 assert.equal(wakeTemplateFor(ownerId,undefined,addRaw),null);assert.equal(wakeTemplateFor(ownerId,raw,undefined),null);assert.equal(wakeTemplateFor(ownerId,"{",addRaw),null);
 const invalid=structuredClone(addon);invalid.evening.task.key=template.morning[0].key;assert.equal(wakeTemplateFor(ownerId,raw,JSON.stringify(invalid)),null);
 invalid.evening.task.key="unique";invalid.evening.task.duration=0;assert.equal(wakeTemplateFor(ownerId,raw,JSON.stringify(invalid)),null);
 invalid.evening.task.duration=5;invalid.morning.afterIndex=6;assert.equal(wakeTemplateFor(ownerId,raw,JSON.stringify(invalid)),null);
 const bad=structuredClone(template);bad.morning.pop();assert.equal(wakeTemplateFor(ownerId,JSON.stringify({ownerId,template:bad}),addRaw),null);
});
test("server accepts stored historic v1 marker and the v2 marker, never mixed counts",()=>{
 const appliedAt="2031-01-01T01:00:00.000Z",v1={version:1,appliedAt,createdCount:10,scheduledCount:9,unscheduledCount:1,existingCount:0},v2={version:2,appliedAt,createdCount:12,scheduledCount:9,unscheduledCount:3,existingCount:1};
 assert.equal(validWakeRoutine(undefined),true);assert.equal(validWakeRoutine(v1),true);assert.equal(validWakeRoutine(v2),true);
 assert.equal(validWakeRoutine({...v1,version:2}),false);assert.equal(validWakeRoutine({...v2,version:1}),false);assert.equal(validWakeRoutine({...v2,scheduledCount:10}),false);
});

test("optional first morning title changes only the title and only for the owner",()=>{
 const override=JSON.stringify({morningFirstTitle:"Example reminder + extra detail"});
 const result=structuredClone(expected);result.morning[0].title="Example reminder + extra detail";
 assert.deepEqual(wakeTemplateFor(ownerId,raw,addRaw,override),result);
 assert.equal(wakeTemplateFor(other,raw,addRaw,override),null);
 assert.equal(wakeTemplateFor(ownerId,"null",addRaw,override),null);
});
test("missing or invalid optional first title preserves the original routine",()=>{
 for(const override of [undefined,"","{","null","[]","{}",JSON.stringify({morningFirstTitle:" "}),JSON.stringify({morningFirstTitle:"x".repeat(181)}),JSON.stringify({morningFirstTitle:123})]){
   assert.deepEqual(wakeTemplateFor(ownerId,raw,addRaw,override),expected);
 }
});
