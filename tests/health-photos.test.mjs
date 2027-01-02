import test from "node:test";
import assert from "node:assert/strict";
import {validPhotoDate,weekOf,photoWeeks,comparablePair,isAcceptedPhoto,maskBounds,MAX_PHOTO_BYTES,accountDbName,visibleAlphaFraction} from "../src/lib/health-photos.ts";
const photo=(id,date,angle="frente",createdAt=0)=>({id,date,angle,createdAt,notes:"",original:new Blob(["x"],{type:"image/png"}),silhouette:null});
test("calendar dates use local date strings and ISO Monday grouping, even on Sunday/year change",()=>{
 assert.equal(validPhotoDate("2027-02-29"),false);
 assert.equal(validPhotoDate("2028-02-29"),true);
 assert.equal(weekOf("2027-01-01"),"2026-12-28");
 assert.equal(weekOf("2027-01-03"),"2026-12-28");
 assert.equal(weekOf("2027-01-04"),"2027-01-04");
 assert.equal(weekOf("2027/01/01"),"");
});
test("comparison only uses like angles and different dates; timeline retains each photo",()=>{
 const rows=[photo("a","2027-01-01"),photo("b","2027-01-08"),photo("c","2027-01-08","frente",1),photo("d","2027-01-07","costas")];
 assert.deepEqual(comparablePair(rows,"frente"),["a","c"]);
 assert.deepEqual(comparablePair(rows,"costas"),["","d"]);
 assert.deepEqual(photoWeeks(rows).map(w=>[w.date,w.photos.map(p=>p.id)]),[["2027-01-04",["c","b","d"]],["2026-12-28",["a"]]]);
});
test("source accepts bounded raster images; rejects empty, SVG and other formats",()=>{
 assert.equal(isAcceptedPhoto(new Blob(["x"],{type:"image/jpeg"})),true);
 assert.equal(isAcceptedPhoto(new Blob([],{type:"image/png"})),false);
 assert.equal(isAcceptedPhoto(new Blob(["x"],{type:"image/svg+xml"})),false);
 assert.equal(isAcceptedPhoto({size:MAX_PHOTO_BYTES+1,type:"image/png"}),false);
});
test("mask guard rejects empty, completely filled, mismatched and tiny masks; extracts contour bounds",()=>{
 const width=20,height=30;
 assert.equal(maskBounds(new Float32Array(width*height),width,height),null);
 assert.equal(maskBounds(new Float32Array(width*height).fill(1),width,height),null);
 assert.equal(maskBounds(new Float32Array(5),width,height),null);
 const pixels=new Float32Array(width*height);
 for(let y=5;y<25;y++)for(let x=6;x<14;x++)pixels[y*width+x]=.9;
 assert.deepEqual(maskBounds(pixels,width,height),{left:6,top:5,right:13,bottom:24,count:160});
});

test("account namespaces are separate and unverified IDs fail closed",()=>{
 const first="00000000-0000-0000-0000-000000000001", second="00000000-0000-0000-0000-000000000002";
 assert.notEqual(accountDbName(first),accountDbName(second));
 assert.throws(()=>accountDbName(""),/Conta não verificada/);
 assert.throws(()=>accountDbName("anonymous"),/Conta não verificada/);
});


test("an empty, fully transparent or scarcely visible PNG is not a valid silhouette",()=>{
 const rgba=new Uint8ClampedArray(4000);
 assert.equal(visibleAlphaFraction(rgba),0);
 for(let i=3;i<400;i+=4) rgba[i]=255;
 assert.equal(visibleAlphaFraction(rgba),.1);
 assert.equal(visibleAlphaFraction(new Uint8ClampedArray(3)),0);
});
