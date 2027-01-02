export const norm=x=>x.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export const fmt=n=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
export const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
export const shift=(d,n)=>{const x=new Date(d+"T12:00");x.setDate(x.getDate()+n);return iso(x)};
const timeRe=/\b([01]?\d|2[0-3])(?:h(?:([0-5]\d))?|:([0-5]\d))(?!\d)/gi;
const getTimes=s=>[...s.matchAll(timeRe)].map(m=>+m[1]*60+Number(m[2]||m[3]||0));
export const overlaps=(a,b)=>a.start!=null&&b.start!=null&&a.start<b.start+b.duration&&b.start<a.start+a.duration;
export function space(items,need,from,until=1320){
 let n=from;for(const t of items.filter(x=>x.start!=null).sort((a,b)=>a.start-b.start)){
 if(t.start+t.duration<=n)continue;if(n+need<=t.start)break;n=t.start+t.duration;
 }return n+need<=until?n:null;
}
export function resolve(items,fixed,end=1320){
 const conflicts=items.filter(x=>x.id!==fixed.id&&overlaps(x,fixed));
 if(conflicts.some(x=>x.fixed))return {error:"Dois compromissos fixos no mesmo horário. Qual deles você quer ajustar?",moves:[]};
 const moves=[];
 for(const x of conflicts){
  const before=x.start;
  const after=space(items.filter(a=>a.id!==x.id),x.duration,fixed.start+fixed.duration,end);
  x.start=after;moves.push({id:x.id,before,after,title:x.title});
 }return {moves};
}
const verbs="vou |tenho |preciso |coloca |coloque |muda |move |marca |marque |faz |fazer |ler |revisar |estudar |treinar |assistir |comprar |pagar |ver ";
const weekdays=["domingo","segunda","terca","quarta","quinta","sexta","sabado"];
function dayFor(s,current){
 if(/\bamanha\b/.test(s))return shift(current,1);
 const at=weekdays.findIndex(x=>new RegExp("\\b"+x+"\\b").test(s));if(at<0)return current;
 const d=new Date(current+"T12:00").getDay();return shift(current,(at-d+7)%7);
}
export function parse(input,base){
 const terms=input.trim().split(/\s*(?:;|\n|\.(?!\d)|,(?!\d))\s*/i).filter(Boolean);
 // Keep commas and conjunctions out of hour expressions, but split new spoken actions.
 const parts=terms.flatMap(p=>p.split(new RegExp("\\s+e\\s+(?=(?:"+verbs+"))","i"))).filter(Boolean)
  .reduce((a,p)=>{if(a.length&&/^prioridade\b/.test(norm(p))&&spokenPriority.test(norm(p)))a[a.length-1]+=" "+p;else a.push(p);return a;},[]);
 return parts.map(raw=>{
  const availability=readAvailability(raw), plan=availability.raw;
  const s=norm(plan), clocks=getTimes(plan), mins=s.match(/\b(\d{1,3})\s*(?:min(?:uto)?s?|min\.)\b/)?.[1];
  const rel=s.match(/\b(?:depois|apos|antes)\s+(?:da|do|de|das|dos)\s+(.+)/)?.[1]?.replace(/[.!?].*$/,"");
  const fixed=/\b(aula|consulta|reuniao|reunião|dentista|exame|compromisso|entrevista|prova)\b/.test(s)||/^(?:marca|marque)\b/.test(s);
  let text=plan.replace(/^\s*(?:eu\s+)?(?:tenho que|tenho|preciso|vou|coloca|coloque|muda|move|marque?|ainda)\s+(?:de\s+)?/i,"")
    .replace(/(?<![\p{L}\p{N}])(?:hoje|amanhã|amanha|terça-feira|quarta-feira|segunda-feira|quinta-feira|sexta-feira|sábado|domingo)(?![\p{L}\p{N}])/giu,"")
    .replace(/\b(?:às|as|para as|de)?\s*\b(?:[01]?\d|2[0-3])(?:h(?:[0-5]\d)?|:[0-5]\d)(?:\s*(?:até|a|às)\s*(?:[01]?\d|2[0-3])(?:h(?:[0-5]\d)?|:[0-5]\d))?/gi,"")
    .replace(/\b(?:por\s+)?\d+\s*min(?:uto)?s?\b/gi,"").replace(/\b(?:por\s+)?meia hora\b/gi,"")
    .replace(/\b(?:depois|após|antes)\s+(?:da|do|de|das|dos)\s+.+$/i,"").replace(/\baté\s+(?:amanhã|segunda(?:-feira)?|terça(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|sábado|domingo)\b.*$/i,"")
    .replace(/\s+(?:às|as|até|a|de)\s*$/i,"").replace(/^[\s.,:-]+|[\s.,:!?-]+$/g,"").replace(/\s+/g," ");
  text=text.replace(/(?:^|\s+)prioridade\s*(?:é\s+|e\s+|[:=-]\s*)?(?:agora|altíssima|altissima|máxima|maxima|alta|média|media|normal|baixa)(?=\s|$)[.!]?/gi," ").trim().replace(/[\s,;:—-]+$/,"");
  text=text.charAt(0).toUpperCase()+text.slice(1);
  const deadline=s.match(/\bate\s+(amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/)?.[1];
  const area=/campanha|lavige|criativo|an[uú]ncio|trabalho/.test(s)?"Trabalho":/ingles/.test(s)?"Inglês":/\bler\b|leitura|livro/.test(s)?"Leitura":/trein|academ/.test(s)?"Treino":/estud|revis|aula|prova/.test(s)?"Estudos":"Pessoal";
  const start=clocks[0]??null,duration=clocks.length>1&&clocks[1]>clocks[0]?clocks[1]-clocks[0]:mins?+mins:/meia hora/.test(s)?30:null;
  return {text,raw,windows:availability.windows,invalidAvailability:availability.invalid,explicitDate:/\b(?:hoje|amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/.test(s),date:deadline?base:dayFor(s,base),due:deadline?dayFor(deadline,base):null,start,duration,priority:inferPriority(raw),priorityExplicit:spokenPriority.test(s),fixed:fixed&&start!==null,area,rel,ambiguous:(availability.invalid||!text||!!rel||(fixed&&start!=null&&!duration))};
 });
}

export const priorities={now:"Agora",high:"Alta",medium:"Média",low:"Baixa"};
export const priorityRank={now:3,high:2,medium:1,low:0};
const spokenPriority=/\bprioridade\s*(?:e\s+|[:=-]\s*)?(agora|altissima|maxima|alta|media|normal|baixa)\b/;
export function inferPriority(raw){
 const s=norm(String(raw??""));
 const p=s.match(spokenPriority)?.[1];
 if(p)return ({agora:"now",altissima:"now",maxima:"now",alta:"high",media:"medium",normal:"medium",baixa:"low"})[p];
 if(/\b(?:sem pressa|quando der|se sobrar tempo|pode esperar|nao e urgente)\b/.test(s))return "low";
 if(/\bagora[.!]?$/.test(s)||/\b(?:agora mesmo|assim que possivel agora|urgencia maxima|imediatamente|para agora|pra agora|isso e agora)\b/.test(s)||/^(?:agora|urgente)\b.*\bagora\b/.test(s))return "now";
 if(/\b(?:urgente|urgencia|muito importante|prazo final|vence hoje|sem falta|nao pode esperar)\b/.test(s))return "high";
 return "medium";
}

const clockPhrase=String.raw`\b(?:[01]?\d|2[0-3])(?:h(?:[0-5]\d)?|:[0-5]\d)(?!\d)`;
function readAvailability(text){
 const range=clockPhrase+String.raw`\s*(?:e|a|até|ate|[-–])\s*`+clockPhrase;
 const banned=new RegExp(String.raw`\b(?:n[aã]o posso(?: fazer)?|indispon[ií]vel|exceto)\s+(?:entre|das|de)\s+`+range,"gi");
 const interval=new RegExp(String.raw`\b(?:s[oó]\s+)?entre\s+`+range,"gi");
 const after=new RegExp(String.raw`\b(?:s[oó]\s+)?(?:depois\s+d[aeo]s?|a\s+partir\s+d[aeo]s?)\s+`+clockPhrase,"gi");
 const before=new RegExp(String.raw`\b(?:s[oó]\s+)?(?:antes\s+d[aeo]s?|no\s+m[aá]ximo\s+[aà]s)\s+`+clockPhrase,"gi");
 let from=null,until=null,unavailable=[],invalid=false;
 const min=n=>{if(Number.isInteger(n))from=Math.max(from??0,n);};
 const max=n=>{if(Number.isInteger(n))until=Math.min(until??1440,n);};
 let raw=text.replace(banned,m=>{const [a,b]=getTimes(m);if(Number.isInteger(a)&&Number.isInteger(b)&&b>a)unavailable.push({start:a,duration:b-a});else invalid=true;return "";});
 raw=raw.replace(interval,m=>{const [a,b]=getTimes(m);min(a);max(b);return "";});
 raw=raw.replace(after,m=>{const [a]=getTimes(m);min(a);return "";});
 raw=raw.replace(before,m=>{const [a]=getTimes(m);max(a);return "";});
 const windows=from!=null||until!=null||unavailable.length?{from,until,unavailable}:null;
 return {raw:raw.trim(),windows,invalid:invalid||(from!=null&&until!=null&&from>=until)};
}

const explicitOrganize=String.raw`(?:(?:j[aá]\s+)?(?:organiz[ae]|organizar|agend[ae]|agendar)(?:\s+(?:isso|essas tarefas|as tarefas|meu dia|o meu dia))?(?:\s+(?:agora|j[aá]))?|(?:j[aá]\s+)?(?:coloc[ae]|colocar|p[oõ]e|ponh[ae])\s+(?:isso\s+)?(?:na\s+agenda|de\s+forma\s+organizada)(?:\s+(?:agora|j[aá]))?)`;
const endCommand=new RegExp(String.raw`(?:\s+e\s+|\s+-\s+)`+explicitOrganize+String.raw`[!?.]*$`,"i");
const loneCommand=new RegExp("^"+explicitOrganize+String.raw`[!?.]*$`,"i");
const keepInQueue=/\b(?:n[aã]o (?:organiz[ae]|organizar|agend[ae]|agendar)|sem agendar|s[oó] na lateral|s[oó] deixa na fila)\b/i;
export function parseCapture(input,base){
 const parts=input.trim().split(/\s*(?:;|\n|\.(?!\d)|,(?!\d))\s*/).filter(Boolean);
 const kept=[];let applyAll=false;
 for(const raw of parts){
  if(loneCommand.test(raw)){applyAll=true;continue;}
  if(/^(?:não|nao)\s+(?:agend[ae]|organiz[ae]|organizar|agendar)(?:\s+(?:isso|agora))?[.!?]*$/i.test(raw))continue;
  if(kept.length&&/^(?:prioridade\b|(?:s[oó]\s+)?(?:depois\s+d|a\s+partir\s+d|antes\s+d|entre\s+)|n[aã]o posso\b|indispon[ií]vel\b)/i.test(raw)){
   kept.at(-1).text+=" "+raw;continue;
  }
  const withCommand=endCommand.test(raw)&&!keepInQueue.test(raw);
  const text=raw.replace(endCommand,"").trim();
  if(text)kept.push({text,withCommand});
 }
 const deny=keepInQueue.test(input);
 return kept.flatMap(({text,withCommand})=>parse(text,base).map(x=>({...x,organizeNow:!deny&&(applyAll||withCommand)})));
}
export function planningBounds(target,intent,end,now=new Date()){
 const current=iso(now);
 if(target<current)return null;
 const live=now.getHours()*60+now.getMinutes()+Number(now.getSeconds()>0||now.getMilliseconds()>0);
 const from=Math.max(480,target===current?live:0,Number.isInteger(intent?.windows?.from)?intent.windows.from:0);
 const until=Math.min(end,Number.isInteger(intent?.windows?.until)?intent.windows.until:1440);
 const blocked=Array.isArray(intent?.windows?.unavailable)?intent.windows.unavailable.filter(a=>Number.isInteger(a?.start)&&Number.isInteger(a?.duration)&&a.duration>0):[];
 return from<until?{from,until,blocked}:null;
}

// Bulk unplacement follows the same semantics as returning one task to the tray.
// Keep the original day and last scheduled slot instead of creating inbox copies.
const validRoutineDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T12:00Z"))&&new Date(d+"T12:00Z").toISOString().slice(0,10)===d;
export function relocateOverdue(state,selectedDate,now=new Date()){
 const today=iso(now),currentMinute=now.getHours()*60+now.getMinutes()+((now.getSeconds()*1000+now.getMilliseconds())/60000);
 // The selected date remains an exclusive cutoff, except today also includes elapsed start times.
 const cutoff=selectedDate<today?selectedDate:today;
 if(!validRoutineDate(selectedDate))throw new TypeError("Data selecionada inválida");
 const days={...state.days},moved=[];
 for(const [date,day] of Object.entries(state.days??{})){
  if(!validRoutineDate(date)||date>cutoff||(date===cutoff&&cutoff!==today)||!Array.isArray(day?.items))continue;
  let changed=false;
  const items=day.items.map(item=>{
   if(!item||item.done||!Number.isInteger(item.start)||item.start<0||item.start>=1440||(date===today&&item.start>=currentMinute))return item;
   const next={...item,start:null,fixed:false,lastSlot:{date,start:item.start}};
   delete next.intent;delete next.manualSlot;
   moved.push({id:item.id,date,start:item.start});changed=true;
   return next;
  });
  if(changed)days[date]={...day,items};
 }
 return {state:moved.length?{...state,days}:state,moved,count:moved.length};
}
export function relocationMatches(state,result){
 return result.moved.every(({id,date,start})=>(state.days?.[date]?.items??[]).some(item=>
  item.id===id&&!item.done&&item.start===null&&item.fixed===false&&item.lastSlot?.date===date&&item.lastSlot.start===start));
}
export const relocationToast=count=>count===1?"1 tarefa foi realocada":count+" tarefas foram realocadas";
