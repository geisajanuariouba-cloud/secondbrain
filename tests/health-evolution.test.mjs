import test from "node:test";
import assert from "node:assert/strict";
import {evolutionPeriods,recordedDifference,alphaContour} from "../src/lib/health-evolution.ts";
test("adjacent seven-day and thirty-day periods remain equal across years and leap day",()=>{
 assert.deepEqual(evolutionPeriods("week","2027-01-01","","2027-01-01"),{a:{start:"2026-12-19",end:"2026-12-25",days:7},b:{start:"2026-12-26",end:"2027-01-01",days:7}});
 assert.deepEqual(evolutionPeriods("month","2028-03-01","","2028-03-01").b,{start:"2028-02-01",end:"2028-03-01",days:30});
});
test("custom comparison preserves length, rejects reversed ranges, invalid dates and future",()=>{
 assert.deepEqual(evolutionPeriods("custom","2027-01-10","2027-01-08","2027-01-10"),{a:{start:"2027-01-05",end:"2027-01-07",days:3},b:{start:"2027-01-08",end:"2027-01-10",days:3}});
 assert.equal(evolutionPeriods("custom","2027-01-08","2027-01-10","2027-01-10"),null);
 assert.equal(evolutionPeriods("week","2027-02-29","","2027-03-01"),null);
 assert.equal(evolutionPeriods("week","2027-01-11","","2027-01-10"),null);
});
test("only comparable, sufficiently observed quantities produce delta",()=>{
 assert.deepEqual(recordedDifference(8,10,2,3),{a:8,b:10,delta:2});
 assert.deepEqual(recordedDifference(10,8,1,3),{a:10,b:8,delta:null});
 assert.deepEqual(recordedDifference(5,10,3,3,false),{a:5,b:10,delta:null});
 assert.deepEqual(recordedDifference(null,10,3,3),{a:null,b:10,delta:null});
});
test("contour uses alpha boundary only, interior and outside remain transparent",()=>{
 const w=20,h=20,rgba=new Uint8ClampedArray(w*h*4);
 for(let y=4;y<16;y++)for(let x=4;x<16;x++)rgba[(y*w+x)*4+3]=255;
 const outline=alphaContour(rgba,w,h,1);
 assert.ok(outline);
 assert.equal(outline[(4*w+4)*4+3],255);
 assert.equal(outline[(10*w+10)*4+3],0);
 assert.equal(outline[(3*w+3)*4+3],0);
 assert.equal(alphaContour(new Uint8ClampedArray(w*h*4),w,h),null);
 assert.equal(alphaContour(new Uint8ClampedArray(w*h*4).fill(255),w,h),null);
});
