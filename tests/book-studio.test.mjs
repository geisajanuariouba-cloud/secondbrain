import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,context,next){return next(specifier==='./model'&&context.parentURL?.endsWith('/escrita/book-model.ts')?'./model.ts':specifier,context)}});
const {blankPage,pageKey,hasContent,dateWindow,monthCells,shiftMonth,contentDates,moveItem,photoFor,writingDelta,formatWritingTime}=await import('../src/app/escrita/book-model.ts');
test('calendar month starts Sunday indices; leap year and year boundaries',()=>{const cells=monthCells('2028-02-12');assert.equal(cells.filter(Boolean).length,29);assert.equal(cells.findIndex(Boolean),2);assert.equal(shiftMonth('2027-01-31',-1),'2026-12-01');assert.equal(dateWindow('2026-12-31')[4],'2027-01-01')});
test('blank pages do not count; actual notes and photos count independently by book and date',()=>{const p=blankPage();assert.equal(hasContent(p),false);const a=pageKey('gratitude','2027-01-01');const b=pageKey('journal','2027-01-01');assert.notEqual(a,b);assert.deepEqual(contentDates({[a]:{...p,note:'hello'},[b]:blankPage()}),['2027-01-01']);const photo={id:'i',kind:'photo',value:'file',x:10,y:10,width:35,rotation:0};assert.equal(photoFor({...p,items:[photo]}),'file');assert.deepEqual(moveItem(photo,93,-4),{...photo,x:65,y:0});assert.equal(photo.x,10)});

test('writing clock pauses when inactive and stops counting after idle cutoff',()=>{assert.equal(writingDelta(1000,4010,1000,true),3010);assert.equal(writingDelta(1000,4010,1000,false),0);assert.equal(writingDelta(1000,95000,1000,true),60000);assert.equal(writingDelta(65000,80000,1000,true),0);assert.equal(formatWritingTime(124000),'02:04');assert.equal(formatWritingTime(3661000),'1:01:01');});
