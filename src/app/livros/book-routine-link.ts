// Uses the existing authenticated same-origin routine endpoint and its CAS revision.
// No production credentials, new database tables, or write on book inspection.
type BookRef={id:string;title:string};
type RecordValue=Record<string,unknown>;
type RoutinePlan=RecordValue & {end:number;dur:number;days:Record<string,RecordValue & {items:RecordValue[];questions:RecordValue[]}>;inbox?:RecordValue[]};
export const bookReviewTaskId=(bookId:string)=>"book-review:"+encodeURIComponent(bookId);
const isRecord=(x:unknown):x is RecordValue=>!!x&&typeof x==="object"&&!Array.isArray(x);
function isPlan(x:unknown):x is RoutinePlan{
 return isRecord(x)&&Number.isInteger(x.end)&&Number.isInteger(x.dur)&&isRecord(x.days)
 && Object.values(x.days).every(x=>isRecord(x)&&Array.isArray(x.items)&&x.items.every(isRecord)&&Array.isArray(x.questions))
 && (x.inbox===undefined||(Array.isArray(x.inbox)&&x.inbox.every(isRecord)));
}
const localDay=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const emptyPlan=():RoutinePlan=>({end:1320,dur:30,days:{}});
export function prepareBookReviewTask(plan:RoutinePlan|null,book:BookRef,now=new Date()):{state:RoutinePlan;exists:boolean}{
 if(!book.id||typeof book.title!=="string"||!book.title.trim())throw new Error("Livro inválido para registrar na rotina.");
 if(plan!==null&&!isPlan(plan))throw new Error("A rotina atual não pôde ser lida; nenhuma tarefa foi alterada.");
 const prior=plan??emptyPlan(),id=bookReviewTaskId(book.id);
 if((prior.inbox??[]).some(x=>x.id===id)||Object.values(prior.days).some(d=>d.items.some(x=>x.id===id)))return {state:prior,exists:true};
 if((prior.inbox??[]).length>=200)throw new Error("A lista Sem horário está cheia. Libere espaço e tente novamente.");
 const alias=Array.isArray(prior.categories)?prior.categories.find(x=>isRecord(x)&&x.name==="Leitura"&&x.hidden===true&&typeof x.alias==="string"&&x.alias.trim()):undefined;
 const area=isRecord(alias)&&typeof alias.alias==="string"?alias.alias:"Leitura";
 const date=localDay(now),title=("Fazer resumo e resenha crítica: "+book.title.trim()).slice(0,180);
 const task={id,title,area,detail:"Releia os insights do livro “"+book.title.trim().slice(0,180)+"” e escreva o resumo e a resenha crítica na seção Livros do Second Brain.",duration:60,start:null,fixed:false,done:false,priority:"medium",due:null,intent:{date,start:null,duration:60,ambiguous:false,fixed:false,explicitDate:false}};
 return {state:{...prior,inbox:[...(prior.inbox??[]),task]},exists:false};
}
type Options={fetcher?:typeof fetch;now?:Date;signal?:AbortSignal};
const fail=(status:number)=>status===401||status===403?"Sua sessão da Rotina expirou. Entre novamente e tente salvar a tarefa.":status===413?"A rotina está no limite de armazenamento. Libere espaço e tente novamente.":"Não foi possível confirmar a tarefa na Rotina. Tente novamente.";
export async function ensureBookReviewTask(book:BookRef,{fetcher=fetch,now=new Date(),signal}:Options={}):Promise<{status:"created"|"exists"}>{
 const endpoint="/rotina/dados";
 let attemptedWrite=false;
 for(let i=0;i<4;i++){
  if(signal?.aborted)throw new Error("Registro na Rotina interrompido. Tente novamente.");
  let response:Response;
  try{response=await fetcher(endpoint,{cache:"no-store",credentials:"same-origin",signal});}
  catch{throw new Error("Sem conexão com a Rotina. Tente novamente.");}
  if(!response.ok)throw new Error(fail(response.status));
  let data:unknown;try{data=await response.json();}catch{throw new Error("Resposta da Rotina inválida. Tente novamente.");}
  if(!isRecord(data)||!(data.state===null||isPlan(data.state))||!(data.revision===null||typeof data.revision==="string"&&Number.isFinite(Date.parse(data.revision)))||((data.state===null)!==(data.revision===null)))throw new Error("Resposta da Rotina inválida. Nenhuma tarefa foi alterada.");
  const next=prepareBookReviewTask(data.state,book,now);
  if(next.exists)return {status:attemptedWrite?"created":"exists"};
  if(i===3)break;
  attemptedWrite=true;
  try{
   response=await fetcher(endpoint,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision:data.revision,state:next.state}),signal});
   if(response.status===409||response.status>=500)continue; // Re-read before any retry; might have been saved.
   if(!response.ok)throw new Error(fail(response.status));
   let saved:unknown;try{saved=await response.json();}catch{continue;}
   if(!isRecord(saved)||typeof saved.revision!=="string"||!Number.isFinite(Date.parse(saved.revision)))continue;
   // CAS accepted; confirm by read-back (including if an independent move followed immediately).
  }catch(e){
   if(e instanceof Error&&/^Sua sessão|^A rotina está|^Não foi possível/.test(e.message))throw e;
   // A lost POST response is not proof of failure; read back deterministic ID first.
  }
 }
 throw new Error("Não consegui confirmar a tarefa na Rotina. As informações do livro continuam salvas. Tente novamente.");
}
