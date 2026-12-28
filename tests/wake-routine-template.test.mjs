import test from "node:test";
import assert from "node:assert/strict";
import {wakeTemplateFor} from "../src/lib/wake-routine-template.ts";
const ownerId="qa-owner",other="qa-other";
const template={morning:Array.from({length:6},(_,i)=>({key:"m"+i,title:"Example A"+i,area:"Pessoal",duration:10})),evening:Array.from({length:4},(_,i)=>({key:"e"+i,title:"Example B"+i,area:"Pessoal",duration:10}))};
const raw=JSON.stringify({ownerId,template,unrelated:"never forward"});
test("only exact configured owner receives the template",()=>{assert.deepEqual(wakeTemplateFor(ownerId,raw),template);assert.equal(wakeTemplateFor(other,raw),null);assert.equal(wakeTemplateFor("",raw),null)});
test("no owner ID or unrelated config appears in response",()=>{const r=wakeTemplateFor(ownerId,raw);assert.deepEqual(Object.keys(r),["morning","evening"]);assert.ok(!JSON.stringify(r).includes("qa-owner"));assert.ok(!JSON.stringify(r).includes("never forward"));});
test("missing, malformed, duplicate-key and invalid-duration config are closed",()=>{assert.equal(wakeTemplateFor(ownerId,undefined),null);assert.equal(wakeTemplateFor(ownerId,"{"),null);const invalid=structuredClone(template);invalid.evening[0].key=invalid.morning[0].key;assert.equal(wakeTemplateFor(ownerId,JSON.stringify({ownerId,template:invalid})),null);invalid.evening[0].key="unique";invalid.evening[0].duration=0;assert.equal(wakeTemplateFor(ownerId,JSON.stringify({ownerId,template:invalid})),null);});
