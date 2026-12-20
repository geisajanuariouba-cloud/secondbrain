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
  const s=norm(raw), clocks=getTimes(raw), mins=s.match(/\b(\d{1,3})\s*(?:min(?:uto)?s?|min\.)\b/)?.[1];
  const rel=s.match(/\b(?:depois|apos|antes)\s+(?:da|do|de|das|dos)\s+(.+)/)?.[1]?.replace(/[.!?].*$/,"");
  const fixed=/\b(aula|consulta|reuniao|reunião|dentista|exame|compromisso|entrevista|prova)\b/.test(s)||/^(?:marca|marque)\b/.test(s);
  let text=raw.replace(/^\s*(?:eu\s+)?(?:tenho que|tenho|preciso|vou|coloca|coloque|muda|move|marque?|ainda)\s+(?:de\s+)?/i,"")
    .replace(/\b(?:hoje|amanhã|amanha|terça-feira|quarta-feira|segunda-feira|quinta-feira|sexta-feira|sábado|domingo)\b/gi,"")
    .replace(/\b(?:às|as|para as|de)?\s*\b(?:[01]?\d|2[0-3])(?:h(?:[0-5]\d)?|:[0-5]\d)(?:\s*(?:até|a|às)\s*(?:[01]?\d|2[0-3])(?:h(?:[0-5]\d)?|:[0-5]\d))?/gi,"")
    .replace(/\b(?:por\s+)?\d+\s*min(?:uto)?s?\b/gi,"").replace(/\b(?:por\s+)?meia hora\b/gi,"")
    .replace(/\b(?:depois|após|antes)\s+(?:da|do|de|das|dos)\s+.+$/i,"").replace(/\baté\s+(?:amanhã|segunda(?:-feira)?|terça(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|sábado|domingo)\b.*$/i,"")
    .replace(/\s+(?:às|as|até|a|de)\s*$/i,"").replace(/^[\s.,:-]+|[\s.,:!?-]+$/g,"").replace(/\s+/g," ");
  text=text.replace(/(?:^|\s+)prioridade\s*(?:é\s+|e\s+|[:=-]\s*)?(?:agora|altíssima|altissima|máxima|maxima|alta|média|media|normal|baixa)(?=\s|$)[.!]?/gi," ").trim().replace(/[\s,;:—-]+$/,"");
  text=text.charAt(0).toUpperCase()+text.slice(1);
  const deadline=s.match(/\bate\s+(amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/)?.[1];
  const area=/campanha|lavige|criativo|an[uú]ncio|trabalho/.test(s)?"Trabalho":/ingles/.test(s)?"Inglês":/\bler\b|leitura|livro/.test(s)?"Leitura":/trein|academ/.test(s)?"Treino":/estud|revis|aula|prova/.test(s)?"Estudos":"Pessoal";
  const start=clocks[0]??null,duration=clocks.length>1&&clocks[1]>clocks[0]?clocks[1]-clocks[0]:mins?+mins:/meia hora/.test(s)?30:null;
  return {text,raw,date:deadline?base:dayFor(s,base),due:deadline?dayFor(deadline,base):null,start,duration,priority:inferPriority(raw),priorityExplicit:spokenPriority.test(s),fixed:fixed&&start!==null,area,rel,ambiguous:(!text||!!rel||(fixed&&start!=null&&!duration))};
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
