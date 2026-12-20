import {iso,shift,fmt,norm,parse,space,overlaps,resolve} from "./model.mjs";
import {exampleState} from "./example.mjs";
const $=x=>document.getElementById(x), today=iso(new Date());
const example=new URLSearchParams(location.search).get("exemplo")==="1";
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let date=today, question=null, undo=null, rec=null, killed=false, liveSpeech="", drag=null, view="day", mini=date.slice(0,7);
const uid=()=>globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2);
const empty=()=>({end:1320,dur:30,days:{}});
let db=empty(), revision=null, ready=false, pending=null, saving=false, errored=false;
const status=(message)=>{$("syncState").textContent=message};
async function loadState(){
 try{
  const response=await fetch("/rotina/dados",{cache:"no-store",credentials:"same-origin"});
  if(!response.ok)throw Error("read");
  const data=await response.json();
  db=data.state??empty(); revision=data.revision??null; ready=true; render();
  status("Plano pessoal · Second Brain");
 }catch{status("Não consegui abrir seu plano. Recarregue antes de fazer alterações.");}
}
async function sync(){
 if(saving||!ready||errored||!pending)return;
 saving=true;
 const next=pending;pending=null;status("Salvando…");
 try{
  const response=await fetch("/rotina/dados",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision,state:next})});
  if(!response.ok){
   if(response.status===409){errored=true;status("O plano mudou em outro dispositivo. Suas últimas mudanças nesta tela não foram salvas; recarregue para ver a versão atual.");}
   else {status("Não consegui salvar agora. Suas alterações continuam aqui. Use Tentar salvar de novo.");}
   pending??=next;
  }else{
   const data=await response.json();revision=data.revision;status("Salvo no Second Brain");
   if(pending)queueMicrotask(sync);
  }
 }catch{pending??=next;status("Sem conexão para salvar. Use Tentar salvar de novo.");}
 finally{saving=false;retry.hidden=!pending||errored;}
}
const retry=document.createElement("button");
retry.className="quiet";retry.type="button";retry.textContent="Tentar salvar de novo";retry.hidden=true;retry.onclick=()=>sync();
$("syncState").after(retry);
const save=()=>{if(!ready)return;if(example){status("Alteração no exemplo · não salva na sua Rotina");return;}pending=JSON.parse(JSON.stringify(db));void sync();};
const day=(d=date)=>db.days[d]??=( {items:[],questions:[]} );
const task=(id,d=date)=>db.days[d]?.items.find(t=>t.id===id);
const validDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T12:00"))&&iso(new Date(d+"T12:00"))===d;
const time=(s)=>{const m=s.match(/^(\d\d):(\d\d)$/);return m?+m[1]*60+ +m[2]:null};
const label=x=>x.toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"});
const when=x=>x.start==null?"":fmt(x.start);
const box=(msg,canUndo=false)=>{
 const el=$("notice");el.innerHTML=safe(msg)+(canUndo?' <button type="button" class="quiet" id="undoBtn">Desfazer</button>':"");el.classList.remove("hidden");
 if(canUndo)$("undoBtn").onclick=()=>{
  if(!undo||!ready||errored)return;
  const u=undo, target=u.target??u.date, origin=u.origin??u.date, found=task(u.id,target);if(!found)return;
  const allowed=u.before==null||!entries(origin).some(x=>x.id!==found.id&&overlaps(x,{...found,start:u.before}));
  if(origin!==target){day(target).items=entries(target).filter(x=>x.id!==u.id);day(origin).items.push(found);}
  found.start=allowed?u.before:null;undo=null;save();render();
  box(allowed?"Movimento desfeito.":"Horário anterior ocupado. A tarefa voltou para a lateral.");
 };
};
const kinds={Trabalho:["work","<rect x='3' y='7' width='18' height='13' rx='3'/><path d='M9 7V4h6v3M3 12h18'/>"],Estudos:["learn","<path d='m2 9 10-5 10 5-10 5L2 9Zm4 2v5l6 3 6-3v-5'/>"],Leitura:["read","<path d='M3 5h6l3 2 3-2h6v14h-6l-3 2-3-2H3zM12 7v14'/>"],Inglês:["lang","<path d='M4 5h10M9 3v2m-4 1c1 5 3 7 7 9m1-9c-1 5-4 7-9 10m11 5 3-8 4 8m-6-3h5'/>"],Treino:["train","<path d='M6 7v10M3 9v6m3-3h12m0-5v10m3-8v6'/>"],Pessoal:["personal","<circle cx='12' cy='12' r='7'/><path d='m9 12 2 2 4-4'/>"]};
const defaultColors={Trabalho:"#BE9CFF",Estudos:"#74BEFF",Leitura:"#8DF19A","Inglês":"#61E6EB",Treino:"#FFC263",Pessoal:"#FF8EBE",Hobbies:"#F7A7FF","Alimentação":"#E5F56C","Filmes e séries":"#B4A9FF",Compras:"#FFB18D",Viagens:"#72DBFF",Financeiro:"#55EAB9",Metas:"#FAE365","Self care":"#FF9DAA"};
const validColor=c=>typeof c==="string"&&/^#[\da-f]{6}$/i.test(c);
function palette(){
 const map=new Map(Object.entries(defaultColors));
 if(Array.isArray(db.categories))for(const c of db.categories){if(c&&typeof c.name==="string"&&validColor(c.color)){if(c.hidden)map.delete(c.name);else map.set(c.name,c.color);}}
 for(const val of Object.values(db.days))for(const x of val.items)if(!map.has(x.area))map.set(x.area,defaultColors.Pessoal);
 return Object.fromEntries(map);
}
function colorProps(area,colors=palette()){
 const c=Object.hasOwn(colors,area)&&validColor(colors[area])?colors[area]:defaultColors.Pessoal;
 const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);
 const l=rgb.map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 return '--task-color:'+c+';--task-ink:'+(l>.18?'#131b2b':'#fff');
}
function categoryRow(name,color){
 return '<div class="category-setting" data-category-original="'+safe(name)+'"><input aria-label="Nome da categoria" data-category-name maxlength="40" value="'+safe(name)+'"><input aria-label="Cor da categoria '+safe(name)+'" data-category-color type="color" value="'+safe(color)+'"></div>';
}
function applyCategories(){
 const rows=[...$("categorySettings").querySelectorAll(".category-setting")];
 const items=rows.map(row=>({old:row.dataset.categoryOriginal,name:row.querySelector("[data-category-name]").value.trim(),color:row.querySelector("[data-category-color]").value}));
 if(items.some(x=>!x.name||x.name.length>40||!validColor(x.color))||new Set(items.map(x=>norm(x.name))).size!==items.length){
  $("prefsError").textContent="Preencha um nome diferente e uma cor para cada categoria.";return false;
 }
 const originalNames=new Set(Object.keys(defaultColors));
 const nextNames=new Set(items.map(x=>x.name));
 // The speech parser's defaults are aliased to renamed categories without changing older entries in unrelated areas.
 const renames=new Map(items.filter(x=>x.old&&x.old!==x.name).map(x=>[x.old,x.name]));
 const implicit=Array.isArray(db.categories)?db.categories.filter(x=>x.hidden&&originalNames.has(x.name)&&!nextNames.has(x.name)):[];
 const renamedDefaults=items.filter(x=>x.old&&x.old!==x.name&&originalNames.has(x.old)&&!nextNames.has(x.old)).map(x=>({name:x.old,color:defaultColors[x.old],hidden:true,alias:x.name}));
 const hidden=[...implicit.map(x=>({...x,alias:renames.get(x.alias)??x.alias})),...renamedDefaults];
 for(const val of Object.values(db.days)){
  for(const x of val.items)if(renames.has(x.area))x.area=renames.get(x.area);
  for(const q of val.questions)if(renames.has(q.x.area))q.x.area=renames.get(q.x.area);
 }
 db.categories=[...items.map(({name,color})=>({name,color})),...hidden];return true;
}
function chosenArea(a){
 const hidden=db.categories?.find(c=>c.name===a&&c.hidden);
 return hidden?.alias||a;
}
let activePalette=null;
const colorStyle=area=>colorProps(area,activePalette??palette());
const theme=area=>Object.hasOwn(kinds,area)?kinds[area]:kinds.Pessoal;
const icon=area=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${theme(area)[1]}</svg>`;
const row=(x,loose=false,d=date)=>`<div class="task cat-${theme(x.area)[0]} ${x.fixed?"fixed":""} ${x.done?"done":""}" style="${colorStyle(x.area)}"><span class="tag">${safe(when(x)||(x.urgent?"Hoje":""))}</span><span class="task-icon">${icon(x.area)}</span><button class="task-body" data-task="${safe(x.id)}" data-task-date="${d}">${safe(x.title)}<small>${safe(x.area)}${x.start!=null?" · "+fmt(x.start)+"–"+fmt(x.start+x.duration):x.duration?" · "+x.duration+" min":""}${x.done?" · Concluído":x.fixed?" · Fixo":""}${loose&&d!==date?" · "+shortDate(d):""}</small></button>${loose&&!x.done?`<button class="grab" data-grab="${safe(x.id)}" data-task-date="${d}" aria-label="Arrastar ou encaixar ${safe(x.title)}" title="Arrastar ou escolher horário">⠿</button>`:""}</div>`;
const longDate=d=>new Date(d+"T12:00").toLocaleDateString("pt-BR",{day:"numeric",month:"long",year:"numeric"});
const shortDate=d=>new Date(d+"T12:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"});
const weekday=d=>new Date(d+"T12:00").toLocaleDateString("pt-BR",{weekday:"short"}).replace(".","");
const weekStart=d=>shift(d,-((new Date(d+"T12:00").getDay()+6)%7));
const monthLabel=ym=>new Date(ym+"-01T12:00").toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
const entries=d=>db.days[d]?.items??[];
const allLoose=()=>Object.entries(db.days).flatMap(([d,v])=>v.items.filter(x=>x.start==null&&!x.fixed&&!x.done).map(x=>({x,d}))).sort((a,b)=>(a.d===date?-1:0)-(b.d===date?-1:0)||a.d.localeCompare(b.d));
const chartTicks=(percentage,total=34)=>Array.from({length:total},(_,i)=>'<i class="'+(i<Math.round(total*percentage/100)?'filled':'')+'" style="--i:'+i+'"></i>').join("");
const flame='<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M13.2 2.4c.5 4.6-1.9 5.7-3.1 7.3-1.1-1-1.3-2.1-1.3-3.4C5.4 9.6 4.5 12 4.5 14.3a7.5 7.5 0 0 0 15 0c0-3-1.6-5.4-3-6.6.2 2-1 2.8-1.6 3.1.6-3.5-.2-5.9-1.7-8.4ZM12 19.7c-1.7 0-3-1.2-3-2.7 0-1.6 1.5-3 2.7-4.2.1 1.2.6 1.9 1.3 2.4.4-.2.7-.6.8-1 .8.8 1.2 1.6 1.2 2.8 0 1.5-1.3 2.7-3 2.7Z"/></svg>';
function overview(items){
 const done=items.filter(x=>x.done).length, scheduled=items.filter(x=>x.start!=null).length, open=items.length-done;
 const percent=items.length?Math.round(done*100/items.length):0;
 const dayComplete=d=>entries(d).some(x=>x.done);
 let anchor=dayComplete(today)?today:shift(today,-1), streak=0;
 while(dayComplete(anchor)){streak++;anchor=shift(anchor,-1);}
 const start=weekStart(today);
 $("streak").innerHTML='<div class="streak-count"><span class="flame">'+flame+'</span><div><strong>'+streak+(streak===1?' dia seguido':' dias seguidos')+'</strong><small>Sequência atual</small></div></div><div class="streak-week"><div class="streak-caption"><strong>Esta semana</strong><small>1 tarefa concluída já conta</small></div><div class="streak-sticks">'+
 Array.from({length:7},(_,i)=>{const d=shift(start,i), active=dayComplete(d);return '<div class="streak-day '+(active?'checked':'')+(d===today?' current':'')+'" aria-label="'+safe(longDate(d)+(active?', concluído':', sem tarefa concluída'))+'"><span>'+ (active?'✓':'')+'</span><small>'+safe(weekday(d))+'</small></div>';}).join("")+'</div></div>';
 $("daySummary").innerHTML=[[items.length,"Tarefas no dia"],[scheduled,"Com horário"],[done,"Concluídas"],[open,"Pendentes"]].map(([n,l])=>'<div><strong>'+n+'</strong><span>'+l+'</span></div>').join("");
 $("progressDay").innerHTML='<div class="progress-dial" role="img" aria-label="'+percent+' por cento concluído">'+chartTicks(percent)+'<strong>'+percent+'<small>%</small></strong></div><div class="progress-copy"><strong>'+done+' de '+items.length+'</strong><span>tarefas concluídas</span><span>'+open+(open===1?' pendente':' pendentes')+'</span></div>';
 const groups=[...items.reduce((a,x)=>a.set(x.area,(a.get(x.area)||0)+1),new Map())].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"pt-BR"));
 $("legend").innerHTML=groups.map(([area,n])=>'<div class="category-bar cat-'+theme(area)[0]+'" style="'+colorStyle(area)+'"><div><span>'+icon(area)+safe(area)+'</span><strong>'+n+'</strong></div><div class="category-track"><i style="width:'+Math.round(n*100/items.length)+'%"></i></div></div>').join("")||'<p class="hint">Sem tarefas neste dia.</p>';
}
function monthDates(ym){
 const first=ym+"-01", from=weekStart(first);
 return Array.from({length:42},(_,i)=>shift(from,i));
}
function monthStep(d,n){
 const first=new Date(d.slice(0,7)+"-01T12:00");first.setMonth(first.getMonth()+n);
 const last=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
 first.setDate(Math.min(+d.slice(8),last));return iso(first);
}
function miniRender(){
 $("miniTitle").textContent=monthLabel(mini);
 const first=weekStart(date), last=shift(first,6);
 $("miniCalendar").innerHTML=["S","T","Q","Q","S","S","D"].map(x=>"<span>"+x+"</span>").join("")+monthDates(mini).map(d=>
  '<button type="button" data-day="'+d+'" aria-label="'+safe(longDate(d))+'" aria-pressed="'+(date===d)+'" class="'+(d.slice(0,7)!==mini?'outside ':'')+(view==="week"&&d>=first&&d<=last?'picked-week':'')+(d===today?' is-today':'')+'"><strong>'+ +d.slice(8)+'</strong>'+(entries(d).some(x=>x.start!=null)?'<i aria-hidden="true"></i>':'')+'</button>').join("");
}
function monthHtml(){
 const headers=Array.from({length:7},(_,i)=>'<span class="month-weekday">'+safe(weekday(shift("2026-01-05",i)))+'</span>').join("");
 return '<div class="month-grid">'+headers+monthDates(date.slice(0,7)).map(d=>{
  const list=entries(d).filter(x=>x.start!=null).sort((a,b)=>a.start-b.start);
  return '<div class="month-cell '+(d.slice(0,7)!==date.slice(0,7)?'outside ':'')+(d===date?'chosen':'')+'" data-drop-date="'+d+'" data-drop="auto"><button class="month-date" type="button" data-day="'+d+'" data-return-day aria-label="Abrir dia '+safe(longDate(d))+'"><strong>'+ +d.slice(8)+'</strong></button>'+
  list.slice(0,3).map(x=>'<button type="button" class="month-event cat-'+theme(x.area)[0]+'" style="'+colorStyle(x.area)+'" data-task="'+safe(x.id)+'" data-task-date="'+d+'">'+fmt(x.start)+' '+safe(x.title)+'</button>').join("")+
  (list.length>3?'<button class="month-more" type="button" data-day="'+d+'" data-return-day>+'+(list.length-3)+'</button>':"")+'</div>';
 }).join("")+'</div>';
}
function weekHtml(){
 const first=weekStart(date), dates=Array.from({length:7},(_,i)=>shift(first,i));
 const all=dates.flatMap(d=>entries(d)).filter(x=>x.start!=null);
 const start=Math.min(480,...all.map(x=>Math.floor(x.start/60)*60));
 const end=Math.min(1440,Math.max(Math.ceil(db.end/60)*60,...all.map(x=>Math.ceil((x.start+x.duration)/60)*60)));
 const slots=Array.from({length:(end-start)/30},(_,i)=>start+i*30);
 let html='<div class="week-wrap"><div class="week-grid"><div class="week-times"><div></div>'+slots.map(n=>'<span>'+ (n%60===0?fmt(n):'')+'</span>').join("")+'</div>';
 for(const d of dates){
  const items=entries(d).filter(x=>x.start!=null);
  html+='<div class="week-col"><button class="week-head" type="button" data-day="'+d+'" data-return-day aria-pressed="'+(d===date)+'"><strong>'+ +d.slice(8)+'</strong><small>'+safe(weekday(d))+'</small></button><div class="week-slots">'+
   slots.map(n=>'<div class="week-slot '+(n%60===0?'on-hour':'')+'" data-drop="'+n+'" data-drop-date="'+d+'"></div>').join("")+
   items.map(x=>'<button class="week-event cat-'+theme(x.area)[0]+(x.done?' finished':'')+'" type="button" data-task="'+safe(x.id)+'" data-task-date="'+d+'" style="top:'+((x.start-start)*.7)+'px;height:'+Math.max(20,x.duration*.7-2)+'px;'+colorStyle(x.area)+'"><strong>'+safe(x.title)+'</strong><small>'+fmt(x.start)+'–'+fmt(x.start+x.duration)+'</small></button>').join("")+'</div></div>';
 }
 return html+'</div></div>';
}
function gaps(start,end){
 const marks=Array.from({length:Math.ceil((end-start)/30)},(_,i)=>start+i*30);
 return '<div class="gap-row"><span class="gap-time">'+fmt(start)+'</span><div class="gap-block"><div class="gap-caption"><span>'+fmt(start)+'–'+fmt(end)+' livre</span><button type="button" class="quiet" data-pick="'+start+'">Encaixar</button></div><div class="gap-slots">'+marks.map(n=>'<span data-drop="'+n+'" class="day-drop" title="'+fmt(n)+'">'+fmt(n)+'</span>').join("")+'</div></div></div>';
}
function render(){
 activePalette=palette();
 $("voiceBtn").disabled=!ready; $("addBtn").disabled=!ready; $("prefsBtn").disabled=!ready;
 $("pretty").textContent=label(new Date(date+"T12:00"));miniRender();
 $("agendaTitle").textContent=view==="week"?"Sua semana":view==="month"?"Seu mês":"Seu dia";
 $("periodTitle").textContent=view==="week"?shortDate(weekStart(date))+" a "+shortDate(shift(weekStart(date),6)):view==="month"?monthLabel(date.slice(0,7)):longDate(date);
 document.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.view===view)));
 $("daypick").value=date;
 $("days").classList.toggle("hidden",view!=="day");
 $("days").innerHTML=Array.from({length:7},(_,i)=>{const d=shift(weekStart(date),i);return '<button type="button" data-day="'+d+'" aria-label="'+safe(longDate(d))+'" aria-pressed="'+(d===date)+'"><small>'+safe(weekday(d))+'</small><strong>'+ +d.slice(8)+'</strong></button>';}).join("");
 const items=entries(date),questions=db.days[date]?.questions??[];
 overview(items);
 const u=items.filter(x=>!x.done&&(x.urgent||x.due&&x.due<=date));
 $("urg").classList.toggle("hidden",!u.length);
 $("urg").innerHTML='<div class="eyebrow">Precisa de atenção</div>'+u.map(x=>'<button type="button" data-task="'+safe(x.id)+'">'+safe(x.title)+'<small>'+safe(x.urgent||(x.due<date?"Prazo vencido":"Vence hoje"))+'</small></button>').join("");
 const listed=items.filter(x=>x.start!=null).sort((a,b)=>a.start-b.start);
 let cur=Math.min(480,listed[0]?.start??480), html="";
 for(const x of listed){if(x.start-cur>=10)html+=gaps(cur,x.start);html+=row(x);cur=Math.max(cur,x.start+x.duration);}
 if(db.end-cur>=10)html+=gaps(cur,db.end);
 $("timeline").classList.toggle("noline",view!=="day");
 $("timeline").innerHTML=view==="week"?weekHtml():view==="month"?monthHtml():html||'<p class="hint">Nenhum bloco com horário.</p>';
 const backlog=allLoose();
 $("backlogCount").textContent=backlog.length;
 $("loose").innerHTML=backlog.map(({x,d})=>row(x,true,d)).join("")||'<p class="hint">Nenhuma tarefa sem horário.</p>';
 $("questionPanel").classList.toggle("hidden",!questions.length);
 $("questions").innerHTML=questions.map(x=>'<div class="task"><span class="tag">?</span><button type="button" class="task-body" data-question="'+safe(x.id)+'">'+safe(x.prompt)+'<small>'+safe(x.raw)+'</small></button></div>').join("");
}
function changeDay(d){if(!validDate(d))return;date=d;mini=d.slice(0,7);$("notice").classList.add("hidden");render();}
function navigatePeriod(n){changeDay(view==="month"?monthStep(date,n):shift(date,n*(view==="week"?7:1)));}
function addQuestion(d,x,prompt){d.questions.push({id:uid(),raw:x.raw,prompt,x})}
function same(a,b){const n=x=>norm(x).replace(/^(?:praticar|fazer|colocar|estudar|ler|revisar|treinar)\s+/,"");return n(a)===n(b)}
function applyParsed(x,opt={}){
 const d=day(x.date??date);
 if(x.ambiguous){addQuestion(d,x,x.rel?`Qual horário devo usar para “${x.text}”?`:`Qual é o horário de término ou a duração de “${x.text}”?`);return {pending:true}}
 const f=d.items.filter(t=>same(t.title,x.text)&&!t.done);
 if(f.length>1){addQuestion(d,x,"Encontrei mais de um item com esse nome. Qual você quer alterar?");return {pending:true}}
 const old=f[0];
 if(old&&x.start==null&&!x.due&&!x.duration)return {unchanged:true};
 const fixed=opt.fixed??(old?old.fixed??false:x.start!==null);
 const n={...(old??{}),id:old?.id||uid(),title:old?.title||x.text,area:old?.area||chosenArea(x.area),start:x.start??old?.start??null,duration:x.duration??old?.duration??db.dur,due:x.due??old?.due??null,fixed,detail:old?.detail||x.raw,origin:opt.origin||old?.origin||null,done:false};
 if(n.start!=null&&(n.duration<1||n.start+n.duration>1440)){addQuestion(d,x,"Qual duração cabe no dia?");return {pending:true}}
 const items=d.items.filter(y=>y.id!==n.id);items.push(n);
 let moves=[];
 if(n.start!=null&&n.fixed){const res=resolve(items,n,db.end);if(res.error){addQuestion(d,x,res.error);return {pending:true}}moves=res.moves}
 else if(n.start!=null&&items.some(y=>y.id!==n.id&&overlaps(y,n))){addQuestion(d,x,"O horário está ocupado. Em qual horário você quer encaixar?");return {pending:true}}
 d.items=items;return {moves,id:n.id};
}
function applyText(){
 const text=$("transcript").value.trim();
 if(!text){$("recStatus").textContent="Fale ou escreva primeiro.";return}
 if(text.length>2800){$("recStatus").textContent="Divida a entrada em partes menores.";return}
 const result=parse(text,date).map(x=>({date:x.date,...applyParsed(x)}));
 const updates=result.filter(x=>x.id).length, waiting=result.filter(x=>x.pending).length;
 const changes=result.flatMap(x=>(x.moves??[]).map(m=>({...m,date:x.date})));
 save();$("capture").close();$("transcript").value="";render();
 if(changes.length){moveNotice(changes);return}
 box(updates||waiting?`${updates} ${updates===1?"item organizado":"itens organizados"}.${waiting?" "+waiting+" em Perguntas.":""}`:"Nada novo para alterar.");
}
function moveNotice(moves){
 if(moves.length===1){undo=moves[0];box(`${undo.title}: ${fmt(undo.before)} → ${undo.after==null?"Pra encaixar":fmt(undo.after)}. O fixo foi mantido.`,true)}
 else{undo=null;box("Blocos flexíveis reajustados: "+moves.map(m=>m.title+" → "+(m.after==null?"Pra encaixar":fmt(m.after))).join("; ")+".")}
}
function detail(id,suggest,origin=date){
 const x=task(id,origin);if(!x)return;
 const flex=!x.fixed&&!x.done, type=x.type??(/\b(call|ligacao|reuniao|chamada)\b/.test(norm(x.title))?"call":"task");
 const areas=Object.keys(palette());if(!areas.includes(x.area))areas.push(x.area);
 $("detail").innerHTML=`<div class="dialog-head"><div><div class="eyebrow">${safe(x.area)}</div><h2>${safe(x.title)}</h2></div><button type="button" class="quiet" data-close="detail">Fechar</button></div>
 <p class="detail-date">${safe(longDate(origin))} · ${x.start==null?"Sem horário":fmt(x.start)+"–"+fmt(x.start+x.duration)}${x.fixed?" · Fixo":""}${x.origin?" · "+safe(x.origin):""}</p>
 <div class="detail-fields"><label class="wide">Nome da tarefa<input id="taskTitle" maxlength="180" value="${safe(x.title)}"></label>
 <label>Categoria<select id="taskArea" aria-label="Categoria">${areas.map(a=>'<option'+(a===x.area?' selected':'')+'>'+safe(a)+'</option>').join("")}</select></label>
 <label>Tipo<select id="taskType" aria-label="Tipo"><option value="task"${type==="task"?" selected":""}>Tarefa</option><option value="call"${type==="call"?" selected":""}>Ligação / reunião</option></select></label>
 <div id="callFields" class="wide detail-fields ${type==="call"?"":"hidden"}"><label>Com quem<input id="callPerson" maxlength="150" value="${safe(x.callPerson)}"></label><label>Link ou telefone<input id="callContact" maxlength="300" value="${safe(x.callContact)}"></label></div>
 <label class="wide">O que precisa sair<textarea id="taskNotes" rows="4" maxlength="2800">${safe(x.detail)}</textarea></label>
 ${x.steps?.length?'<div class="wide"><h3>Passos</h3><ol class="steps">'+x.steps.map(s=>'<li>'+safe(s)+'</li>').join("")+'</ol></div>':""}
 </div><button type="button" class="primary" id="taskSave">Salvar detalhes</button>
 ${flex?`<div class="detail-schedule"><h3>Encaixar no calendário</h3><div class="detail-fields"><label>Dia<input id="moveDay" aria-label="Dia" type="date" value="${x.start==null?date:origin}"></label><label>Início<input id="moveTime" aria-label="Início" type="time" value="${suggest!=null?fmt(suggest):x.start==null?"":fmt(x.start)}"></label></div><button type="button" class="quiet" id="placeBtn">Encaixar</button></div>`:""}
 <p id="placeError" role="alert"></p><div class="detail-footer"><button type="button" class="quiet" id="doneBtn">${x.done?"Reabrir tarefa":"Marcar como concluída"}</button>${!x.fixed&&x.start!=null?'<button type="button" class="quiet" id="unplace">Voltar para tarefas</button>':""}</div>`;
 if(!$("detail").open)$("detail").showModal();
 $("taskType").onchange=()=>$("callFields").classList.toggle("hidden",$("taskType").value!=="call");
 const readDetails=()=>{
  const title=$("taskTitle").value.trim(), area=$("taskArea").value, type=$("taskType").value;
  if(!title){$("placeError").textContent="Escreva um nome para a tarefa.";return null;}
  return {title,area,type,detail:$("taskNotes").value.trim(),callPerson:$("callPerson").value.trim(),callContact:$("callContact").value.trim()};
 };
 $("taskSave").onclick=()=>{const patch=readDetails();if(!patch||!ready||errored)return;Object.assign(x,patch);save();render();$("detail").close();box("Detalhes salvos.");};
 if($("placeBtn"))$("placeBtn").onclick=()=>{
  const patch=readDetails();if(!patch)return;
  const err=place(id,time($("moveTime").value),origin,$("moveDay").value,patch);
  if(err)$("placeError").textContent=err;else $("detail").close();
 };
 $("doneBtn").onclick=()=>{if(!ready||errored)return;x.done=!x.done;save();render();$("detail").close();box(x.done?"Tarefa concluída.":"Tarefa reaberta.");};
 if($("unplace"))$("unplace").onclick=()=>{if(!ready||errored)return;x.start=null;save();render();$("detail").close();box("Tarefa voltou para a lateral.");};
}
function place(id,n,origin=date,target=date,patch=null){
 const t=task(id,origin);
 if(!ready||errored||!t||t.fixed||t.done||!validDate(target)||n==null||n<0)return "Escolha um dia e um horário livre.";
 if(n+t.duration>db.end||entries(target).some(x=>x.id!==id&&overlaps(x,{...t,start:n})))return "Não cabe aí. Escolha outro intervalo.";
 const before=t.start;
 if(origin!==target){day(origin).items=entries(origin).filter(x=>x.id!==id);day(target).items.push(t);}
 if(patch)Object.assign(t,patch);
 t.start=n;undo={id,origin,target,before};save();render();box(t.title+" · "+shortDate(target)+" às "+fmt(n)+".",true);return null;
}
function picker(n){
 $("resolve").innerHTML='<div class="dialog-head"><h2>Encaixar às '+fmt(n)+'</h2><button type="button" class="quiet" data-close="resolve">Fechar</button></div><p>Escolha uma tarefa sem horário.</p>'+
 allLoose().map(({x,d})=>'<button type="button" class="quiet" data-fit="'+safe(x.id)+'" data-task-date="'+d+'" data-time="'+n+'">'+safe(x.title)+' · '+x.duration+' min</button> ').join("")+'<p id="selectError" role="alert"></p>';
 $("resolve").showModal();
}
function detailQuestion(id){
 question=day().questions.find(x=>x.id===id);if(!question)return;
 const needsEnd=question.prompt.includes("término");
 $("resolve").innerHTML=`<div class="dialog-head"><h2>Resolver pergunta</h2><button class="quiet" data-close="resolve">Fechar</button></div><p>${safe(question.prompt)}</p><p class="hint">${safe(question.raw)}</p><label>${needsEnd?"Horário de término":"Escolher o horário"}<input type="time" id="answerTime"></label><button class="primary" id="answerBtn">Aplicar resposta</button><button class="quiet" id="dismissQuestion">Descartar pergunta</button><p id="selectError" role="alert"></p>`;
 $("resolve").showModal();
 $("dismissQuestion").onclick=()=>{day().questions=day().questions.filter(x=>x.id!==id);$("resolve").close();save();render()};
 $("answerBtn").onclick=()=>{
  const n=time($("answerTime").value);if(n==null){$("selectError").textContent="Escolha um horário.";return}
  const x={...question.x,ambiguous:false};
  if(needsEnd){if(n<=x.start){$("selectError").textContent="O término deve ser depois do início.";return}x.duration=n-x.start}
  else{x.start=n;x.fixed=false}
  day().questions=day().questions.filter(x=>x.id!==id);
  const out=applyParsed(x,{fixed:x.fixed});save();render();$("resolve").close();
  if(out.moves?.length)moveNotice(out.moves.map(m=>({...m,date:x.date})));
  else box(out.pending?"O conflito continua; veja a nova pergunta.":"Resposta aplicada.");
 };
}
function startDrag(e,b){
 if(e.button!==0||!ready||errored)return;
 const d=b.dataset.taskDate||date, t=task(b.dataset.grab,d);if(!t)return;
 drag={id:t.id,date:d,startX:e.clientX,startY:e.clientY,pointer:e.pointerId,moved:false,node:null};
 b.setPointerCapture(e.pointerId);
}
function dropTarget(el){
 const point=el?.closest("[data-drop]");
 if(!point)return null;
 const target=point.dataset.dropDate||date;
 return {point,target,n:point.dataset.drop==="auto"?"auto":Number(point.dataset.drop)};
}
let didDrag=false, scrollFrame=0;
function updateDrag(){
 if(!drag?.moved)return;
 const {clientX,clientY}=drag,pos=dropTarget(document.elementFromPoint(clientX,clientY));
 const t=task(drag.id,drag.date);
 drag.node.style.left=Math.max(4,Math.min(innerWidth-170,clientX+12))+"px";
 drag.node.style.top=Math.max(6,clientY-40)+"px";
 document.querySelectorAll("[data-drop].active").forEach(el=>el.classList.remove("active"));
 if(pos){pos.point.classList.add("active");drag.node.textContent=t.title+" · "+(pos.n==="auto"?shortDate(pos.target):fmt(pos.n));}
 else drag.node.textContent=t.title;
}
function autoScroll(){
 if(!drag?.moved){scrollFrame=0;return;}
 const {clientX:x,clientY:y}=drag;const week=document.elementFromPoint(x,y)?.closest(".week-wrap");
 if(week){const r=week.getBoundingClientRect();if(y>r.bottom-34)week.scrollTop+=9;else if(y<r.top+34)week.scrollTop-=9;if(x>r.right-26)week.scrollLeft+=9;else if(x<r.left+26)week.scrollLeft-=9;}
 if(y<52)window.scrollBy(0,-9);if(y>innerHeight-58)window.scrollBy(0,9);
 updateDrag();scrollFrame=requestAnimationFrame(autoScroll);
}
document.addEventListener("pointerdown",e=>{didDrag=false;const b=e.target.closest("[data-grab]");if(b)startDrag(e,b);});
document.addEventListener("pointermove",e=>{
 if(!drag||e.pointerId!==drag.pointer)return;
 if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<7)return;
 if(!drag.moved){drag.moved=true;drag.node=document.createElement("div");drag.node.className="dragLabel";document.body.append(drag.node);}
 drag.clientX=e.clientX;drag.clientY=e.clientY;updateDrag();if(!scrollFrame)scrollFrame=requestAnimationFrame(autoScroll);
});
function endDrag(e,cancel=false){
 if(!drag||e.pointerId!==drag.pointer)return;
 const d=drag;drag=null;cancelAnimationFrame(scrollFrame);scrollFrame=0;
 if(!d.moved)return;
 didDrag=true;setTimeout(()=>didDrag=false,250);d.node?.remove();
 document.querySelectorAll("[data-drop].active").forEach(el=>el.classList.remove("active"));
 if(cancel)return;
 const pos=dropTarget(document.elementFromPoint(e.clientX,e.clientY));
 if(!pos){box("Solte no calendário ou abra o card para escolher o horário.");return;}
 const t=task(d.id,d.date);if(!t)return;
 const n=pos.n==="auto"?space(entries(pos.target),t.duration,480,db.end):pos.n;
 if(n==null){box("Não há espaço livre nesse dia. A tarefa continua na lateral.");return;}
 const err=place(d.id,n,d.date,pos.target);if(err)box(err);
}
document.addEventListener("pointerup",e=>endDrag(e));
document.addEventListener("pointercancel",e=>endDrag(e,true));
document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(didDrag&&(b.closest("#timeline")||b.hasAttribute("data-grab")))return;
 if(b.dataset.view){view=b.dataset.view;render();}
 if(b.dataset.day){if(b.hasAttribute("data-return-day"))view="day";changeDay(b.dataset.day);}
 if(b.dataset.task)detail(b.dataset.task,null,b.dataset.taskDate||date);
 if(b.dataset.grab)detail(b.dataset.grab,null,b.dataset.taskDate||date);
 if(b.dataset.pick)picker(+b.dataset.pick);
 if(b.dataset.fit){const err=place(b.dataset.fit,+b.dataset.time,b.dataset.taskDate||date,date);if(err)$("selectError").textContent=err;else $("resolve").close();}
 if(b.dataset.question)detailQuestion(b.dataset.question);
 if(b.dataset.close)$(b.dataset.close).close();
});
$("monthPrev").onclick=()=>{mini=monthStep(mini+"-01",-1).slice(0,7);miniRender();};
$("monthNext").onclick=()=>{mini=monthStep(mini+"-01",1).slice(0,7);miniRender();};
$("periodPrev").onclick=()=>navigatePeriod(-1);
$("periodNext").onclick=()=>navigatePeriod(1);
$("daypick").onchange=e=>e.target.value&&changeDay(e.target.value);
$("todayBtn").onclick=()=>changeDay(today);
$("railToggle").onclick=()=>{
 const minimized=$("taskTray").classList.toggle("minimized");
 $("taskTray").parentElement.classList.toggle("tray-folded",minimized);
 $("trayContent").hidden=minimized;
 $("railToggle").textContent=minimized?"‹":"›";
 $("railToggle").setAttribute("aria-expanded",String(!minimized));
 $("railToggle").setAttribute("aria-label",minimized?"Expandir tarefas":"Minimizar tarefas");
 $("railToggle").title=$("railToggle").getAttribute("aria-label");
};
const openCapture=()=>{if(!ready||errored)return;$("recStatus").textContent="";$("capture").showModal()};
$("voiceBtn").onclick=openCapture;$("addBtn").onclick=openCapture;
$("capClose").onclick=()=>$("capture").close();
$("capture").addEventListener("close",()=>{if(rec){killed=true;rec.abort();rec=null;$("record").textContent="Iniciar microfone"}});
$("apply").onclick=()=>{if(!rec)applyText();else {rec.stop();$("recStatus").textContent="Finalizando a transcrição…"}};
$("record").onclick=()=>{
 if(rec){rec.stop();return}
 const Voice=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Voice){$("recStatus").textContent="Microfone não disponível nesta página. Use o campo de texto.";return}
 killed=false;liveSpeech="";const mic=new Voice();rec=mic;mic.lang="pt-BR";mic.continuous=true;mic.interimResults=true;
 mic.onstart=()=>{$("record").textContent="Parar e organizar";$("recStatus").textContent="Ouvindo…"};
 mic.onresult=e=>{liveSpeech=Array.from(e.results).map(r=>r[0]?.transcript??"").join(" ");$("transcript").value=liveSpeech};
 mic.onerror=()=>{killed=true;$("recStatus").textContent="O microfone não transcreveu. Você pode usar o texto."};
 mic.onend=()=>{rec=null;$("record").textContent="Iniciar microfone";if(!killed&&liveSpeech.trim()&&$("capture").open)applyText()};
 try{mic.start()}catch{rec=null;$("recStatus").textContent="Não consegui abrir o microfone. Você pode digitar."}
};
$("prefsBtn").onclick=()=>{
 $("endPref").value=fmt(db.end);$("durPref").value=db.dur;
 $("prefsError").textContent="";
 $("categorySettings").innerHTML=Object.entries(palette()).map(([name,color])=>categoryRow(name,color)).join("");
 $("preferences").showModal();
};
$("categoryAdd").onclick=()=>{
 const settings=$("categorySettings");
 if(settings.children.length>=32){$("prefsError").textContent="Você pode ter até 32 categorias.";return;}
 settings.insertAdjacentHTML("beforeend",categoryRow("","#BE9CFF"));
 settings.lastElementChild.querySelector("[data-category-name]").focus();
};
$("prefClose").onclick=()=>$("preferences").close();
$("savePrefs").onclick=()=>{
 const n=time($("endPref").value),d=+$("durPref").value;
 if(n==null||n<540||!Number.isInteger(d)||d<5||d>180){$("prefsError").textContent="Use um fim de dia a partir das 09h e duração de 5 a 180 min.";return;}
 if(!ready||errored||!applyCategories())return;
 db.end=n;db.dur=d;save();$("preferences").close();render();box("Preferências atualizadas.");
};
if(example){
 db=exampleState(today);ready=true;
 $("exampleBanner").classList.remove("hidden");$("exampleLink").classList.add("hidden");
 render();status("Dados fictícios · só para testar");
}else{render();void loadState();}
