import test from "node:test";
import assert from "node:assert/strict";
import {recordProgress,startReading,progress,sumSessions,streak,dayKey,updatedPage} from "../src/app/livros/reading-model.ts";
const base={id:"fixture",title:"Generic title",author:"Generic writer",genre:[],status:"Lendo",currentPage:20,totalPages:200};
const now=new Date(2030,3,5,14,0).getTime();
const active=b=>({...startReading(b,"free",0,"s",now),resumedAt:null,elapsed:0});
test("manual page progress without a timer logs the exact page range",()=>{
 const r=recordProgress(active(base),base,{unit:"page",start:20,end:37,complete:false,manual:true,now});
 assert.equal(r.session.pages,17);assert.equal(r.session.seconds,0);assert.equal(r.book.currentPage,37);assert.equal(r.book.currentPercent,undefined);
 assert.equal(sumSessions([r.session]).days,1);
});
test("Kindle percentage stays exact even with no page count and counts as active reading",()=>{
 const b={...base,currentPage:0,totalPages:0,format:"Kindle",currentPercent:12.5};
 const r=recordProgress(active(b),b,{unit:"percent",start:12.5,end:18.3,complete:false,manual:true,now});
 assert.equal(r.session.pages,0);assert.equal(r.session.startPercent,12.5);assert.equal(r.session.endPercent,18.3);assert.equal(progress(r.book),18.3);assert.equal(sumSessions([r.session]).days,1);assert.equal(streak([r.session],dayKey(now)),1);
});
test("known pages are estimated from Kindle without prematurely finishing on rounding",()=>{
 const b={...base,totalPages:10,currentPage:9,currentPercent:90};
 const r=recordProgress(active(b),b,{unit:"percent",start:90,end:99.9,complete:false,manual:false,now});
 assert.equal(r.book.currentPage,10);assert.equal(r.book.status,"Lendo");assert.equal(progress(r.book),99.9);assert.equal(r.session.pagesEstimated,true);
 const end=recordProgress(active(r.book),r.book,{unit:"percent",start:99.9,end:100,complete:false,manual:false,now});
 assert.equal(end.book.status,"Concluído");assert.equal(progress(end.book),100);
});
test("backdated reading records historical progress without regressing the book, and invalid ranges are rejected",()=>{
 const b={...base,currentPage:100};
 const r=recordProgress(active(b),b,{unit:"page",start:20,end:30,complete:false,manual:true,now});
 assert.equal(r.session.pages,10);assert.equal(r.book.currentPage,100);
 assert.equal(recordProgress(active(b),b,{unit:"page",start:40,end:30,complete:false,manual:true,now}),null);
 assert.equal(recordProgress(active(b),b,{unit:"percent",start:10,end:100.5,complete:false,manual:true,now}),null);
});
