import {iso,shift,fmt,norm,parse,space,overlaps,resolve} from "./model.mjs";
const $=x=>document.getElementById(x), today=iso(new Date());
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let date=today, selected=null, question=null, undo=null, rec=null, killed=false, liveSpeech="", drag=null, view="day", mini=date.slice(0,7);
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
const save=()=>{if(!ready)return;pending=JSON.parse(JSON.stringify(db));void sync();};
const day=(d=date)=>db.days[d]??=( {items:[],questions:[]} );
const task=id=>day().items.find(t=>t.id===id);
const time=(s)=>{const m=s.match(/^(\d\d):(\d\d)$/);return m?+m[1]*60+ +m[2]:null};
const label=x=>x.toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"});
const when=x=>x.start==null?"":fmt(x.start);
const box=(msg,canUndo=false)=>{const el=$("notice");el.innerHTML=safe(msg)+(canUndo?' <button class="quiet" id="undoBtn">Desfazer</button>':"");el.classList.remove("hidden");if(canUndo)$("undoBtn").onclick=()=>{if(!undo)return;const d=day(undo.date);const found=d.items.find(x=>x.id===undo.id);if(!found)return;const allowed=!d.items.some(x=>x.id!==found.id&&overlaps(x,{...found,start:undo.before}));found.start=allowed?undo.before:null;undo=null;save();render();box(allowed?"Horário anterior restaurado.":"O horário anterior segue ocupado. A atividade voltou para Pra encaixar.")}};
const kinds={Trabalho:["work","<rect x='3' y='7' width='18' height='13' rx='3'/><path d='M9 7V4h6v3M3 12h18'/>"],Estudos:["learn","<path d='m2 9 10-5 10 5-10 5L2 9Zm4 2v5l6 3 6-3v-5'/>"],Leitura:["read","<path d='M3 5h6l3 2 3-2h6v14h-6l-3 2-3-2H3zM12 7v14'/>"],Inglês:["lang","<path d='M4 5h10M9 3v2m-4 1c1 5 3 7 7 9m1-9c-1 5-4 7-9 10m11 5 3-8 4 8m-6-3h5'/>"],Treino:["train","<path d='M6 7v10M3 9v6m3-3h12m0-5v10m3-8v6'/>"],Pessoal:["personal","<circle cx='12' cy='12' r='7'/><path d='m9 12 2 2 4-4'/>"]};
const theme=area=>kinds[area]||kinds.Pessoal;
const icon=area=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${theme(area)[1]}</svg>`;
const row=(x,loose=false)=>`<div class="task cat-${theme(x.area)[0]} ${x.fixed?"fixed":""} ${x.done?"done":""}"><span class="tag">${safe(when(x)||(x.urgent?"Hoje":""))}</span><span class="task-icon">${icon(x.area)}</span><button class="task-body" data-task="${safe(x.id)}">${safe(x.title)}<small>${safe(x.area)}${x.start!=null?" · "+fmt(x.start)+"–"+fmt(x.start+x.duration):x.duration?" · "+x.duration+" min":""}${x.done?" · Concluído":x.fixed?" · Fixo":""}</small></button>${loose&&!x.done?`<button class="grab" data-grab="${safe(x.id)}" aria-label="Arrastar ou encaixar ${safe(x.title)}" title="Arrastar ou escolher horário">⠿</button>`:""}</div>`;
function monthDates(ym){
 const first=ym+"-01";const from=shift(first,-((new Date(first+"T12:00").getDay()+6)%7));
 return Array.from({length:42},(_,i)=>shift(from,i));
}
function tinyDate(d,large=false){
 const inside=d.slice(0,7)===(large?date.slice(0,7):mini);
 const list=db.days[d]?.items?.filter(x=>x.start!=null&&!x.done)??[];
 return `<button type="button" data-day="${d}" ${large?'data-return-day':''} aria-label="${safe(label(new Date(d+"T12:00")))}" aria-pressed="${date===d}" class="${inside?"":"outside"}"><strong>${+d.slice(8)}</strong>${large?list.slice(0,2).map(x=>`<small class="cat-${theme(x.area)[0]}">${safe(x.title)}</small>`).join(""):list.length?'<i aria-hidden="true"></i>':""}</button>`;
}
function monthMove(n){const k=new Date(mini+"-01T12:00"); k.setMonth(k.getMonth()+n);mini=iso(k).slice(0,7);render()}
function miniRender(){
 $("miniTitle").textContent=new Date(mini+"-01T12:00").toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
 $("miniCalendar").innerHTML=["S","T","Q","Q","S","S","D"].map(x=>"<span>"+x+"</span>").join("")+monthDates(mini).map(d=>tinyDate(d)).join("");
 $("legend").innerHTML=["Trabalho","Estudos","Leitura","Inglês","Treino","Pessoal"].map(a=>`<span class="cat-${theme(a)[0]}"><i>${icon(a)}</i>${a}</span>`).join("");
}
function weekHtml(){
 const first=shift(date,-((new Date(date+"T12:00").getDay()+6)%7));const dates=Array.from({length:7},(_,i)=>shift(first,i));
 const slots=Array.from({length:14},(_,i)=>i+8);
 let html='<div class="week-wrap"><div class="week-grid"><div class="week-times"><div></div>'+slots.map(h=>`<span>${fmt(h*60)}</span>`).join("")+'</div>';
 for(const d of dates){
  const stamp=new Date(d+"T12:00");const items=db.days[d]?.items?.filter(x=>x.start!=null)??[];
  html+=`<div class="week-col"><button class="week-head" data-day="${d}" data-return-day aria-pressed="${d===date}"><strong>${stamp.getDate()}</strong><small>${stamp.toLocaleDateString("pt-BR",{weekday:"short"})}</small></button><div class="week-slots">${slots.map(h=>`<div class="week-slot" data-drop="${h*60}" data-drop-date="${d}"></div>`).join("")}
  ${items.filter(x=>x.start>=480&&x.start<1320).map(x=>`<button class="week-event cat-${theme(x.area)[0]}" data-task="${safe(x.id)}" data-task-date="${d}" style="top:${(x.start-480)*.7}px;min-height:${Math.max(27,x.duration*.7-3)}px"><strong>${safe(x.title)}</strong><small>${fmt(x.start)}</small></button>`).join("")}</div></div>`;
 }
 return html+"</div></div>";
}
const gaps=(start,end)=>`<div class="drop" data-drop="${start}" data-until="${end}"><span>${fmt(start)}–${fmt(end)} · Livre</span><button class="quiet" data-pick="${start}">Encaixar</button></div>`;
function render(){
 $("voiceBtn").disabled=!ready; $("addBtn").disabled=!ready; $("prefsBtn").disabled=!ready;
 $("pretty").textContent=label(new Date(date+"T12:00"));miniRender();
 $("agendaTitle").textContent=view==="week"?"Sua semana":view==="month"?"Seu mês":"Seu dia";document.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.view===view)));
 $("daypick").value=date;
 $("days").innerHTML=Array.from({length:7},(_,i)=>{const d=shift(date,i-3),x=new Date(d+"T12:00");return `<button type="button" data-day="${d}" aria-label="${safe(label(x))}" aria-pressed="${d===date}"><small>${safe(x.toLocaleDateString("pt-BR",{weekday:"short"}))}</small><strong>${x.getDate()}</strong></button>`}).join("");
 const {items,questions}=day();
 const u=items.filter(x=>!x.done&&(x.urgent||x.due&&x.due<=date));
 $("urg").classList.toggle("hidden",!u.length);
 $("urg").innerHTML='<div class="eyebrow">Precisa de atenção</div>'+u.map(x=>`<button data-task="${safe(x.id)}">${safe(x.title)}<small>${safe(x.urgent||(x.due<date?"Prazo vencido":"Vence hoje"))}</small></button>`).join("");
 const listed=items.filter(x=>x.start!=null).sort((a,b)=>a.start-b.start);
 let cur=480, html="";
 for (const x of listed){if(x.start-cur>=10)html+=gaps(cur,x.start);html+=row(x);cur=Math.max(cur,x.start+x.duration)}
 if(db.end-cur>=10)html+=gaps(cur,db.end);
 $("timeline").classList.toggle("noline",view!=="day");
 $("timeline").innerHTML=view==="week"?weekHtml():view==="month"?'<div class="month-grid">'+monthDates(date.slice(0,7)).map(d=>tinyDate(d,true)).join("")+'</div>':html||'<p class="hint">Nenhum bloco com horário.</p>';
 $("loose").innerHTML=items.filter(x=>x.start==null).map(x=>row(x,true)).join("")||'<p class="hint">Nenhuma atividade aguardando horário.</p>';
 $("questionPanel").classList.toggle("hidden",!questions.length);
 $("questions").innerHTML=questions.map(x=>`<div class="task"><span class="tag">?</span><button class="task-body" data-question="${safe(x.id)}">${safe(x.prompt)}<small>${safe(x.raw)}</small></button></div>`).join("")||'<p class="hint">Nenhuma pergunta em aberto.</p>';
}
function changeDay(d){date=d;mini=d.slice(0,7);undo=null;$("notice").classList.add("hidden");render()}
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
 const n={...(old??{}),id:old?.id||uid(),title:old?.title||x.text,area:old?.area||x.area,start:x.start??old?.start??null,duration:x.duration??old?.duration??db.dur,due:x.due??old?.due??null,fixed,detail:old?.detail||x.raw,origin:opt.origin||old?.origin||null,done:false};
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
function detail(id,suggest){
 const x=task(id);if(!x)return;selected=id;
 $("detail").innerHTML=`<div class="dialog-head"><div><div class="eyebrow">${safe(x.area)}</div><h2>${safe(x.title)}</h2></div><button class="quiet" data-close="detail">Fechar</button></div>
 <p>${x.start==null?"Sem horário":fmt(x.start)+"–"+fmt(x.start+x.duration)}${x.fixed?" · Fixo":""}${x.origin?" · "+safe(x.origin):""}</p>
 <h3>O que precisa sair</h3><p>${safe(x.detail||"Detalhes ainda não informados.")}</p>
 ${x.steps?.length?`<h3>Passos</h3><ol class="steps">${x.steps.map(s=>"<li>"+safe(s)+"</li>").join("")}</ol>`:""}
 ${!x.fixed&&!x.done?`<h3>Escolher horário</h3><label>Início<input id="moveTime" type="time" value="${suggest!=null?fmt(suggest):x.start==null?"":fmt(x.start)}"></label><button class="primary" id="placeBtn">Encaixar</button><p id="placeError" role="alert"></p>`:""}

 <div><button class="quiet" id="doneBtn">${x.done?"Reabrir tarefa":"Marcar como concluída"}</button>${!x.fixed&&x.start!=null?'<button class="quiet" id="unplace">Voltar para Pra encaixar</button>':""}</div>`;
 if(!$("detail").open)$("detail").showModal();
 if($("placeBtn"))$("placeBtn").onclick=()=>{const n=time($("moveTime").value), err=place(id,n);if(err)$("placeError").textContent=err;else $("detail").close()};

 $("doneBtn").onclick=()=>{x.done=!x.done;save();render();$("detail").close();box(x.done?"Tarefa concluída.":"Tarefa reaberta.")};
 if($("unplace"))$("unplace").onclick=()=>{x.start=null;save();render();$("detail").close();box("Atividade voltou pra encaixar.")};
}
function place(id,n){
 const t=task(id);if(!ready||errored||!t||t.fixed||t.done||n==null)return "Escolha um horário livre.";
 if(n+t.duration>db.end||day().items.some(x=>x.id!==id&&overlaps(x,{...t,start:n})))return "Não cabe aí. Escolha outro intervalo.";
 t.start=n;save();render();box(`${t.title} encaixado às ${fmt(n)}.`);return null;
}
function picker(n){
 $("resolve").innerHTML=`<div class="dialog-head"><h2>Encaixar às ${fmt(n)}</h2><button class="quiet" data-close="resolve">Fechar</button></div><p>Escolha uma atividade flexível.</p>`+
 day().items.filter(x=>x.start==null&&!x.done&&!x.fixed).map(x=>`<button class="quiet" data-fit="${safe(x.id)}" data-time="${n}">${safe(x.title)} · ${x.duration} min</button> `).join("")+
 '<p id="selectError" role="alert"></p>';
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
 if(e.button!==0)return;
 const t=task(b.dataset.grab);if(!t)return;
 drag={id:t.id,startX:e.clientX,startY:e.clientY,pointer:e.pointerId,moved:false,node:null};
 b.setPointerCapture(e.pointerId);
}
document.addEventListener("pointerdown",e=>{const b=e.target.closest("[data-grab]");if(b)startDrag(e,b)});
document.addEventListener("pointermove",e=>{
 if(!drag||e.pointerId!==drag.pointer)return;
 if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<7)return;
 if(!drag.moved){drag.moved=true;drag.node=document.createElement("div");drag.node.className="dragLabel";drag.node.textContent=task(drag.id)?.title;document.body.append(drag.node)}
 drag.node.style.left=Math.min(window.innerWidth-140,e.clientX+10)+"px";
 drag.node.style.top=Math.max(6,e.clientY-42)+"px";
 document.querySelectorAll(".drop.active").forEach(x=>x.classList.remove("active"));
 const el=document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-drop]");if(el){el.classList.add("active");drag.node.textContent=`${task(drag.id)?.title} · ${fmt(+el.dataset.drop)}`}
 if(e.clientY<72)window.scrollBy(0,-10);if(e.clientY>innerHeight-72)window.scrollBy(0,10);
});
let didDrag=false;
function endDrag(e,cancel=false){
 if(!drag||e.pointerId!==drag.pointer)return;
 const d=drag;drag=null;
 if(!d.moved)return;
 didDrag=true;setTimeout(()=>didDrag=false,220);
 d.node?.remove();
 document.querySelectorAll(".drop.active").forEach(el=>el.classList.remove("active"));
 if(cancel)return;
 const el=document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-drop]");
 if(el){
  const target=el.dataset.dropDate;
  if(target&&target!==date){box("Escolha o dia antes de encaixar uma atividade dele.");return}
  const err=place(d.id,+el.dataset.drop);if(err)box(err)
 }
 else box("Solte numa janela livre ou use Escolher horário.");
}
document.addEventListener("pointerup",e=>endDrag(e));
document.addEventListener("pointercancel",e=>endDrag(e,true));
document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.view){view=b.dataset.view;render()}
 if(b.dataset.day){if(b.hasAttribute("data-return-day"))view="day";changeDay(b.dataset.day)}
 if(b.dataset.task){if(b.dataset.taskDate)changeDay(b.dataset.taskDate);detail(b.dataset.task)}
 if(b.dataset.grab&&!didDrag)detail(b.dataset.grab);
 if(b.dataset.pick)picker(+b.dataset.pick);
 if(b.dataset.fit){const err=place(b.dataset.fit,+b.dataset.time);if(err)$("selectError").textContent=err;else $("resolve").close()}
 if(b.dataset.question)detailQuestion(b.dataset.question);
 if(b.dataset.close)$(b.dataset.close).close();
});
$("monthPrev").onclick=()=>monthMove(-1);$("monthNext").onclick=()=>monthMove(1);
$("daypick").onchange=e=>e.target.value&&changeDay(e.target.value);$("todayBtn").onclick=()=>changeDay(today);
const openCapture=()=>{if(!ready||errored)return;$("recStatus").textContent="";$("capture").showModal()};
$("voiceBtn").onclick=openCapture;$("addBtn").onclick=openCapture;
$("capClose").onclick=()=>$("capture").close();
$("capture").addEventListener("close",()=>{if(rec){killed=true;rec.abort();rec=null;$("record").textContent="Iniciar microfone"}});
$("sample").onclick=()=>$("transcript").value="Aula às 14h até 15h; ler 20 min; fazer inglês depois do treino.";
$("apply").onclick=()=>{if(!rec)applyText();else {rec.stop();$("recStatus").textContent="Finalizando a transcrição…"}};
$("record").onclick=()=>{
 if(rec){rec.stop();return}
 const Voice=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Voice){$("recStatus").textContent="Microfone não disponível nesta página. Use o texto ou o exemplo.";return}
 killed=false;liveSpeech="";const mic=new Voice();rec=mic;mic.lang="pt-BR";mic.continuous=true;mic.interimResults=true;
 mic.onstart=()=>{$("record").textContent="Parar e organizar";$("recStatus").textContent="Ouvindo…"};
 mic.onresult=e=>{liveSpeech=Array.from(e.results).map(r=>r[0]?.transcript??"").join(" ");$("transcript").value=liveSpeech};
 mic.onerror=()=>{killed=true;$("recStatus").textContent="O microfone não transcreveu. Você pode usar o texto."};
 mic.onend=()=>{rec=null;$("record").textContent="Iniciar microfone";if(!killed&&liveSpeech.trim()&&$("capture").open)applyText()};
 try{mic.start()}catch{rec=null;$("recStatus").textContent="Não consegui abrir o microfone. Você pode digitar."}
};
$("prefsBtn").onclick=()=>{$("endPref").value=fmt(db.end);$("durPref").value=db.dur;$("preferences").showModal()};
$("prefClose").onclick=()=>$("preferences").close();
$("savePrefs").onclick=()=>{const n=time($("endPref").value),d=+$("durPref").value;if(n==null||n<540||!Number.isInteger(d)||d<5||d>180){box("Use um fim de dia a partir das 09h e duração de 5 a 180 min.");return}db.end=n;db.dur=d;save();$("preferences").close();render();box("Preferências atualizadas.")};
render();
void loadState();
