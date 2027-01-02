import test from "node:test";
import assert from "node:assert/strict";
import {prepareBookReviewTask,ensureBookReviewTask,bookReviewTaskId} from "../src/app/livros/book-routine-link.ts";
const book={id:"qa1/a",title:"Livro de teste"},now=new Date(2030,0,2,11,0);
const response=(data,status=200)=>Response.json(data,{status});
const base=()=>({end:1320,dur:30,days:{"2030-01-02":{items:[{id:"existing",title:"Existing"}],questions:[]}},sound:false,inbox:[]});
test("appends to Sem horário, with no other changes",()=>{
 const prior=base();const prepared=prepareBookReviewTask(prior,book,now);
 assert.equal(prepared.exists,false);assert.deepEqual(prepared.state.days,prior.days);
 assert.equal(prior.inbox.length,0);const task=prepared.state.inbox[0];
 assert.equal(task.id,bookReviewTaskId(book.id));assert.equal(task.start,null);assert.equal(task.done,false);assert.equal(task.fixed,false);
 assert.equal(task.intent.date,"2030-01-02");assert.equal(task.area,"Leitura");assert.match(task.title,/resumo e resenha crítica/);assert.match(task.detail,/insights/);
 assert.equal(prepareBookReviewTask(prepared.state,book).exists,true);
 prepared.state.days["2030-01-02"].items.push({...task,start:600,done:true});prepared.state.inbox=[];
 assert.equal(prepareBookReviewTask(prepared.state,book).exists,true);
});
test("uses existing category aliases, refuses invalid state or full inbox",()=>{
 const prior={...base(),categories:[{name:"Leitura",hidden:true,alias:"Estudos"}]};
 assert.equal(prepareBookReviewTask(prior,book).state.inbox[0].area,"Estudos");
 assert.throws(()=>prepareBookReviewTask({...base(),days:{bad:{}}},book),/não pôde ser lida/);
 assert.throws(()=>prepareBookReviewTask({...base(),inbox:Array.from({length:200},(_,i)=>({id:String(i)}))},book),/cheia/);
});
test("initial empty routine creates and confirms a task with same-origin CAS",async()=>{
 let state=null,revision=null,posts=0,reads=0;
 const typecheck=await ensureBookReviewTask(book,{now,fetcher:async(url,opts)=>{
  assert.equal(url,"/rotina/dados");assert.equal(opts.credentials,"same-origin");
  if(opts.method!=="POST"){reads++;return response({state,revision});}
  posts++;const p=JSON.parse(opts.body);assert.equal(p.revision,revision);state=p.state;revision="2030-01-02T11:00:00.000Z";
  return response({revision});
 }});
 assert.equal(typecheck.status,"created");assert.equal(posts,1);assert.equal(reads,2);
 assert.equal(state.inbox.length,1);
});
test("handles concurrent update and lost POST response without duplicate task",async()=>{
 let state=base(),revision="2030-01-02T10:00:00.000Z",posts=0;
 const fetcher=async(url,opts)=>{
  if(opts.method!=="POST")return response({state,revision});
  posts++;const p=JSON.parse(opts.body);
  if(posts===1){state={...state,inbox:[{id:"concurrent"}]};revision="2030-01-02T10:01:00.000Z";return response({},409);}
  assert.equal(p.revision,revision);state=p.state;revision="2030-01-02T10:02:00.000Z";throw Error("lost response");
 };
 assert.equal((await ensureBookReviewTask(book,{now,fetcher})).status,"created");
 assert.deepEqual(state.inbox.map(x=>x.id),["concurrent",bookReviewTaskId(book.id)]);
 assert.equal((await ensureBookReviewTask(book,{now,fetcher})).status,"exists");assert.equal(posts,2);
});
test("never writes malformed or unauthenticated responses, and bounded retries surface failure",async()=>{
 let writes=0;
 await assert.rejects(ensureBookReviewTask(book,{fetcher:async(_,opts)=>{writes+=Number(opts.method==="POST");return response({},401);}}),/sessão/);
 await assert.rejects(ensureBookReviewTask(book,{fetcher:async(_,opts)=>{writes+=Number(opts.method==="POST");return response({state:null,revision:"2030-01-02T11:00:00Z"});}}),/inválida/);
 assert.equal(writes,0);
 await assert.rejects(ensureBookReviewTask(book,{fetcher:async(_,opts)=>opts.method==="POST"?(writes++,response({},409)):response({state:null,revision:null})}),/não consegui confirmar/i);assert.equal(writes,3);
});
