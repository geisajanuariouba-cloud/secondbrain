import {defaultColors,validColor,paletteFor} from "./categories.mjs?v=18";
import {iso,shift,fmt,norm,parse,space,overlaps,resolve,priorities,priorityRank,inferPriority,parseCapture,planningBounds,relocateOverdue,relocationMatches,relocationToast} from "./model.mjs?v=16";
import {sound,pulse,reduced,animateCount,unlockSound,confetti} from "./interaction.mjs?v=11";
import {applyWakeRoutine,cancelWakeRoutine,validateWakeTemplate,parseWakeTime,adaptivePlan} from "./wake-routine.mjs?v=7";
const $=x=>document.getElementById(x);
let today=iso(new Date());
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let date=today, question=null, undo=null, rec=null, killed=false, liveSpeech="", drag=null, view="day", mini=date.slice(0,7);
const uid=()=>globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2);
const DAY_END=24*60;
const empty=()=>({end:1320,dur:30,days:{}});
let db=empty(), revision=null, ready=false, pending=null, saving=false, errored=false, wakePending=null, cancelWakePending=null, wakeTemplate=null, relocationPending=null;
const status=(message)=>{const n=$("syncState");n.textContent=message;n.classList.toggle("sr-local",!/^Não|^Sem conexão|^O plano mudou/.test(message));};
async function loadState(){
 try{
  const response=await fetch("/rotina/dados",{cache:"no-store",credentials:"same-origin"});
  if(!response.ok)throw Error("read");
  const data=await response.json();
  db=data.state??empty(); revision=data.revision??null; wakeTemplate=validateWakeTemplate(data.wakeRoutineTemplate)?data.wakeRoutineTemplate:null;ready=true; render();
  status("Plano pessoal · Second Brain");
 }catch{status("Não consegui abrir seu plano. Recarregue antes de fazer alterações.");}
}
async function sync(){
 if(saving||!ready||errored||!pending)return;
 saving=true;updateRelocationButton();updateWakeButton();
 const next=pending;pending=null;status("Salvando…");
 const currentWake=wakePending&&next.days[wakePending.date]?.wakeRoutine?.appliedAt===wakePending.appliedAt?wakePending:null;
 const currentCancel=cancelWakePending&&!next.days[cancelWakePending.date]?.wakeRoutine?cancelWakePending:null;
 const currentRelocation=relocationPending;
 try{
  const response=await fetch("/rotina/dados",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision,state:next})});
  if(!response.ok){
   if(response.status===409){errored=true;status("O plano mudou em outro dispositivo. Suas últimas mudanças nesta tela não foram salvas; recarregue para ver a versão atual.");}
   else {status("Não consegui salvar agora. Suas alterações continuam aqui. Use Tentar salvar de novo.");}
   pending??=next;
   if(currentWake)toast(response.status===409?"Rotina não salva. Recarregue para conferir.":"Rotina ainda não salva. Tente salvar de novo.");
   if(currentCancel)toast(response.status===409?"Cancelamento não salvo. Recarregue para conferir.":"Cancelamento ainda não salvo. Tente salvar de novo.");
   if(currentRelocation)toast(response.status===409?"Realocação não salva. Recarregue para conferir.":"Realocação ainda não salva. Tente salvar de novo.");
  }else{
   const data=await response.json();if(typeof data.revision!=="string"||!Number.isFinite(Date.parse(data.revision)))throw Error("invalid revision");
   revision=data.revision;status("Salvo no Second Brain");
   if(currentWake&&wakePending?.appliedAt===currentWake.appliedAt){
    wakePending=null;updateWakeButton();
    toast(currentWake.created===0?"Sua rotina de hoje já estava na agenda.":currentWake.unscheduled?`Rotina salva: ${currentWake.scheduled} com horário e ${currentWake.unscheduled} sem horário.${currentWake.fixedUnavailable?" "+currentWake.fixedTitle+": horário fixo indisponível.":""}`:`Rotina salva: ${currentWake.created} tarefas adicionadas.`);
    cue("drop");
   }
   if(currentCancel&&cancelWakePending===currentCancel){
    cancelWakePending=null;updateWakeButton();
    toast(`Rotina cancelada: ${currentCancel.removed} tarefas removidas.${currentCancel.preservedCompleted?" Concluídas preservadas.":""}`);cue("drop");
   }
   if(currentRelocation&&relocationPending===currentRelocation){
    relocationPending=null;
    if(relocationMatches(next,currentRelocation)){toast(relocationToast(currentRelocation.count));cue("drop");}
    else toast("Plano salvo, mas não foi possível confirmar a realocação original.");
   }
   if(pending)queueMicrotask(sync);
  }
 }catch{pending??=next;status("Sem conexão para salvar. Use Tentar salvar de novo.");if(currentWake)toast("Rotina não salva. Confira a conexão e tente de novo.");if(currentCancel)toast("Cancelamento não salvo. Confira a conexão e tente de novo.");if(currentRelocation)toast("Realocação não salva. Confira a conexão e tente de novo.");}
 finally{saving=false;retry.hidden=!pending||errored;updateWakeButton();updateRelocationButton();}
}
const retry=document.createElement("button");
retry.className="quiet retry-sync";retry.type="button";retry.textContent="Tentar salvar de novo";retry.hidden=true;retry.onclick=()=>sync();
$("taskTray").querySelector(".flexible-panel").append($("syncState"),retry);
const save=()=>{if(!ready)return;pending=JSON.parse(JSON.stringify(db));void sync();};
const day=(d=date)=>db.days[d]??=( {items:[],questions:[]} );
const inbox=()=>db.inbox??=[];
const task=(id,d=date)=>d==="inbox"?inbox().find(t=>t.id===id):db.days[d]?.items.find(t=>t.id===id);
const detach=(id,d)=>{if(d==="inbox")db.inbox=inbox().filter(t=>t.id!==id);else day(d).items=entries(d).filter(x=>x.id!==id);};
const cue=(kind)=>void sound(kind,db.sound!==false);
for(const type of ["pointerdown","pointerup","keydown"])document.addEventListener(type,e=>{
 if(e.isTrusted&&db.sound!==false)void unlockSound();
},{capture:true,passive:true});
const closingPanels=new WeakMap();
function cancelExit(panel){
 if(!panel)return;
 const animation=closingPanels.get(panel);closingPanels.delete(panel);
 animation?.cancel();delete panel.dataset.closing;
}
function closePanel(panel,{restore=null,audible=true}={}){
 if(!panel?.open||closingPanels.has(panel))return;
 if(panel.id==="capture"&&rec){
  killed=true;const mic=rec;rec=null;mic.abort();$("record").textContent="Iniciar microfone";
 }
 if(audible)cue("close");
 const finish=()=>{
  delete panel.dataset.closing;
  if(panel.open)panel.close();
  if(restore?.isConnected)restore.focus({preventScroll:true});
 };
 const x=panel.id==="detail"?(panel.dataset.side==="left"?3:panel.dataset.side==="right"?-3:0):0;
 const y=panel.id==="detail"&&panel.dataset.side==="below"?-5:5;
 const animation=pulse(panel,[{opacity:Number(getComputedStyle(panel).opacity),transform:"none"},{opacity:0,transform:`translate(${x}px,${y}px) scale(.985)`}],{duration:138,easing:"cubic-bezier(.33,.05,.69,.47)",fill:"forwards"});
 if(!animation){finish();return;}
 closingPanels.set(panel,animation);panel.dataset.closing="true";
 animation.finished.then(()=>{
  if(closingPanels.get(panel)!==animation)return;
  closingPanels.delete(panel);finish();animation.cancel();
 }).catch(()=>{});
}
const modalPanels=["capture","resolve","wakeDialog"];
for(const id of modalPanels){
 const panel=$(id);
 panel.addEventListener("cancel",e=>{e.preventDefault();closePanel(panel);});
 let pressOutside=false;
 const outside=e=>{const r=panel.getBoundingClientRect();return e.target===panel&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);};
 panel.addEventListener("pointerdown",e=>{pressOutside=outside(e);});
 panel.addEventListener("pointercancel",()=>{pressOutside=false;});
 panel.addEventListener("pointerup",e=>{if(pressOutside&&outside(e))closePanel(panel);pressOutside=false;});
}
if(window.parent!==window){
 try{
  const outer=window.parent.document;
  const dismissOutside=()=>{closeTaskMenu();["detail",...modalPanels].forEach(id=>closePanel($(id)));};
  outer.addEventListener("pointerdown",dismissOutside,{capture:true,passive:true});
  window.addEventListener("pagehide",()=>outer.removeEventListener("pointerdown",dismissOutside,true),{once:true});
 }catch{/* Only the same-origin app shell can dismiss a card from outside the frame. */}
}
const checkSvg='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4 10-10"/></svg>';
let toastTimer;
function toast(message){
 const t=$("routineToast");clearTimeout(toastTimer);t.textContent=message;t.classList.add("shown");
 pulse(t,[{transform:"translate(-50%,9px)",opacity:0},{transform:"translate(-50%,0)",opacity:1}]);
 toastTimer=setTimeout(()=>{t.classList.remove("shown");},2350);
}
function completeTask(id,origin,byIcon=false,source=null){
 if(!ready||errored)return;
 const t=task(id,origin);if(!t)return;
 const newDone=!t.done, originalRect=source?.getBoundingClientRect();
 const frame=document.querySelector(".week-wrap"),pos=frame?[frame.scrollLeft,frame.scrollTop]:null;
 // An inbox task can be done without ever having a time. Record it on today, still unscheduled.
 if(origin==="inbox"){detach(id,origin);day(today).items.push(t);}
 t.done=newDone;save();render();
 if(pos){const current=document.querySelector(".week-wrap");if(current){current.scrollLeft=pos[0];current.scrollTop=pos[1];}}
 const marker=document.querySelector('[data-complete="'+CSS.escape(id)+'"]');
 if(byIcon&&marker)marker.focus({preventScroll:true});
 pulse(marker,[{transform:"scale(.75)"},{transform:"scale(1.12)",offset:.62},{transform:"scale(1)"}],{duration:315});
 const bounds=marker?.getBoundingClientRect();
 if(newDone)confetti(bounds?.top>=0&&bounds?.bottom<=innerHeight?marker:originalRect?{getBoundingClientRect:()=>originalRect}:$("agendaTitle"));
 toast(newDone?"✓ Tarefa concluída":"Tarefa reaberta");cue(newDone?"done":"click");
}
const validDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+"T12:00"))&&iso(new Date(d+"T12:00"))===d;
const time=(s)=>{const m=s.match(/^(\d\d):(\d\d)$/);return m?+m[1]*60+ +m[2]:null};
const label=x=>x.toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"});
const when=x=>x.start==null?(Number.isInteger(x.intent?.start)?fmt(x.intent.start):Number.isInteger(x.lastSlot?.start)?fmt(x.lastSlot.start):""):fmt(x.start);
const box=(msg,canUndo=false)=>{
 const el=$("notice");el.innerHTML=safe(msg)+(canUndo?' <button type="button" class="quiet" id="undoBtn">Desfazer</button>':"");el.classList.remove("hidden");
 if(canUndo)$("undoBtn").onclick=()=>{
  if(!undo||!ready||errored)return;
  const u=undo;
  if(u.kind==="delete"){
   if(task(u.item.id,u.origin))return;
   const list=u.origin==="inbox"?inbox():day(u.origin).items;
   if(u.origin==="inbox"&&list.length>=200){toast("A lateral está cheia");return;}
   list.splice(Math.min(u.index,list.length),0,u.item);
   undo=null;save();render();box("Exclusão desfeita.");cue("capture");return;
  }
  const target=u.target??u.date, origin=u.origin??u.date, found=task(u.id,target);if(!found)return;
  if(origin!==target){detach(u.id,target);if(origin==="inbox"){found.intent=u.intent;inbox().push(found);}else day(origin).items.push(found);}
  found.start=u.before;if(typeof u.beforeFixed==="boolean")found.fixed=u.beforeFixed;
  if(u.beforeManual)found.manualSlot=true;else delete found.manualSlot;
  undo=null;save();render();
  box("Movimento desfeito.");
 };
};
const kinds={Trabalho:["work","<rect x='3' y='7' width='18' height='13' rx='3'/><path d='M9 7V4h6v3M3 12h18'/>"],Estudos:["learn","<path d='m2 9 10-5 10 5-10 5L2 9Zm4 2v5l6 3 6-3v-5'/>"],Leitura:["read","<path d='M3 5h6l3 2 3-2h6v14h-6l-3 2-3-2H3zM12 7v14'/>"],Inglês:["lang","<path d='M4 5h10M9 3v2m-4 1c1 5 3 7 7 9m1-9c-1 5-4 7-9 10m11 5 3-8 4 8m-6-3h5'/>"],Treino:["train","<path d='M6 7v10M3 9v6m3-3h12m0-5v10m3-8v6'/>"],Pessoal:["personal","<circle cx='12' cy='12' r='7'/><path d='m9 12 2 2 4-4'/>"]};
const palette=()=>paletteFor(db);
function colorProps(area,colors=palette()){
 const c=Object.hasOwn(colors,area)&&validColor(colors[area])?colors[area]:defaultColors.Pessoal;
 const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);
 const l=rgb.map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 return '--task-color:'+c+';--task-ink:'+(l>.18?'#131b2b':'#fff');
}
function chosenArea(a){
 const hidden=db.categories?.find(c=>c.name===a&&c.hidden);
 return hidden?.alias||a;
}
let activePalette=null;
const colorStyle=area=>colorProps(area,activePalette??palette());
const theme=area=>Object.hasOwn(kinds,area)?kinds[area]:kinds.Pessoal;
const icon=area=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${theme(area)[1]}</svg>`;
const priorityOf=(x,d=date)=>{
 if(x.priority&&Object.hasOwn(priorities,x.priority))return x.priority;
 if(x.urgent||x.due&&x.due<=d)return "high";
 return inferPriority(x.detail||x.title);
};
const rankOf=(x,d)=>priorityRank[priorityOf(x,d)];
const priorityChip=(x,d=date,compact=false)=>{
 const p=priorityOf(x,d), label=priorities[p];
 return '<span class="priority-chip p-'+p+(compact?' compact':'')+'" title="Prioridade '+label+'" aria-label="Prioridade '+label+'"><i aria-hidden="true"></i>'+(compact?'':label)+'</span>';
};
const priorityOptions=x=>Object.entries(priorities).map(([key,label])=>'<option value="'+key+'"'+(key===priorityOf(x)?" selected":"")+'>'+label+'</option>').join("");
const row=(x,loose=false,d=date,parallel=false)=>{
 const hue=theme(x.area)[0], colors=colorStyle(x.area);
 const suggest=d==="inbox"&&x.intent?.start!=null?" · pedido: "+fmt(x.intent.start):"";
 const info=safe(x.area)+(x.start!=null?" · "+fmt(x.start)+"–"+fmt(x.start+x.duration):" · "+x.duration+" min")+suggest+(x.done?" · Concluído":x.fixed?" · Fixo":"");
 if(loose)return `<div class="inbox-card cat-${hue}${x.done?" inbox-done":""}" style="${colors}" data-grab="${safe(x.id)}" data-task-date="${d}" draggable="false"><button type="button" class="task-icon task-check${x.done?" checked":""}" data-complete="${safe(x.id)}" data-task-date="${d}" aria-pressed="${!!x.done}" aria-label="${x.done?"Reabrir":"Concluir"} ${safe(x.title)}" title="${x.done?"Reabrir tarefa":"Marcar como concluída"}">${x.done?checkSvg:icon(x.area)}</button><button type="button" class="inbox-body" data-task="${safe(x.id)}" data-task-date="${d}" draggable="false"><strong>${safe(x.title)}</strong><small>${info}</small>${priorityChip(x,d==="inbox"?date:d)}</button></div>`;
 return `<div class="task cat-${hue} ${x.fixed?"fixed":""} ${x.done?"done":""}" style="${colors}"><span class="tag">${safe(when(x))}${parallel?"–"+fmt(x.start+x.duration):""}</span><button type="button" class="task-icon task-check${x.done?" checked":""}" data-complete="${safe(x.id)}" data-task-date="${d}" aria-pressed="${!!x.done}" aria-label="${x.done?"Reabrir":"Concluir"} ${safe(x.title)}" title="${x.done?"Reabrir tarefa":"Marcar como concluída"}">${x.done?checkSvg:icon(x.area)}</button><button class="task-body" data-task="${safe(x.id)}" data-return="${safe(x.id)}" draggable="false" data-task-date="${d}">${safe(x.title)}<small>${info}</small>${priorityChip(x,d)}</button></div>`;
};
const longDate=d=>new Date(d+"T12:00").toLocaleDateString("pt-BR",{day:"numeric",month:"long",year:"numeric"});
const shortDate=d=>new Date(d+"T12:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"});
const weekday=d=>new Date(d+"T12:00").toLocaleDateString("pt-BR",{weekday:"short"}).replace(".","");
const weekStart=d=>shift(d,-((new Date(d+"T12:00").getDay()+6)%7));
const monthLabel=ym=>new Date(ym+"-01T12:00").toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
const entries=d=>db.days[d]?.items??[];
const allLoose=(includeDone=false)=>[
 ...inbox().map(x=>({x,d:"inbox"})),
 ...Object.entries(db.days).flatMap(([d,v])=>v.items.filter(x=>x.start==null&&!x.fixed&&(includeDone||!x.done)).map(x=>({x,d})))
 ].sort((a,b)=>Number(a.x.done)-Number(b.x.done)||rankOf(b.x,date)-rankOf(a.x,date)||(a.d===date?-1:0)-(b.d===date?-1:0)||a.d.localeCompare(b.d));
const chartTicks=(percentage,total=34)=>Array.from({length:total},(_,i)=>'<i class="'+(i<Math.round(total*percentage/100)?'filled':'')+'" style="--i:'+i+'"></i>').join("");
const flame='<svg aria-hidden="true" viewBox="0 0 24 24"><defs><linearGradient id="routineFireGradient" x1="0" y1="0" x2="0" y2="1"><stop class="fire-tip" offset="0%"/><stop class="fire-mid" offset="54%"/><stop class="fire-base" offset="100%"/></linearGradient></defs><path class="fire-outer" fill="url(#routineFireGradient)" d="M13.1 1.9c.5 4.7-2 5.9-3.2 7.6-1.1-.9-1.5-2.1-1.4-3.5C5.2 9.3 4.2 11.8 4.2 14.3a7.8 7.8 0 0 0 15.6 0c0-3.2-1.6-5.6-3-6.8.1 1.9-.9 2.7-1.7 3.2.6-3.5-.2-6-2-8.8Z"/><path class="fire-core" fill="currentColor" d="M12 20.4c-1.9 0-3.4-1.4-3.4-3.2 0-1.7 1.5-3.5 2.9-4.7.2 1.1.8 2 1.6 2.5.4-.3.8-.8 1-1.3 1 1 1.4 2 1.4 3.5 0 1.8-1.6 3.2-3.5 3.2Z"/></svg><span class="fire-sparks" aria-hidden="true"><b></b><b></b><b></b></span>';
const fireLevel=n=>n===0?0:n<3?1:n<7?2:n<14?3:n<30?4:5;
let streakResize=null;
function fillRecentDays(dayComplete){
 streakResize?.disconnect();
 const list=$("streak").querySelector(".streak-sticks");
 if(!list)return;
 let last=0;
 const draw=()=>{
  if(!list.isConnected)return;
  const gap=innerWidth<=760?4:6, minimum=innerWidth<=760?32:43;
  const count=Math.max(2,Math.min(31,Math.floor((list.clientWidth+gap)/(minimum+gap))));
  if(last===count)return;
  last=count;list.style.setProperty("--recent-days",String(count));
  list.innerHTML=Array.from({length:count},(_,i)=>{
   const d=shift(today,i-count+1),active=dayComplete(d);
   return '<div class="streak-day '+(active?'checked':'')+(d===today?' current':'')+'" aria-label="'+safe(longDate(d)+(active?', concluído':', sem tarefa concluída'))+'" title="'+safe(longDate(d))+'"><small>'+safe(weekday(d).toUpperCase())+'</small><strong>'+ +d.slice(8)+'</strong><span aria-hidden="true">'+(active?'✓':'')+'</span></div>';
  }).join("");
 };
 draw();
 if(typeof ResizeObserver==="function"){streakResize=new ResizeObserver(draw);streakResize.observe(list);}
}
function overview(items){
 const done=items.filter(x=>x.done).length, open=items.length-done;
 const percent=items.length?Math.round(done*100/items.length):0;
 const previous=Number($("progressDay").dataset.percent??0), priorStreak=Number($("streak").dataset.count??0);
 $("progressDay").dataset.percent=percent;
 const dayComplete=d=>entries(d).some(x=>x.start!=null&&x.done);
 let anchor=dayComplete(today)?today:shift(today,-1), streak=0;
 while(dayComplete(anchor)){streak++;anchor=shift(anchor,-1);}
 const level=fireLevel(streak);
 $("streak").innerHTML='<div class="streak-count" data-fire-level="'+level+'"><span class="flame" aria-hidden="true">'+flame+'</span><div><strong><span id="streakNumber">'+streak+'</span>'+(streak===1?' dia seguido':' dias seguidos')+'</strong><small>Sequência atual</small></div></div><div class="streak-week"><div class="streak-caption"><strong>Últimos dias</strong><small>1 tarefa com horário concluída já conta</small></div><div class="streak-sticks" aria-label="Últimos dias"></div></div>';
 fillRecentDays(dayComplete);
 $("progressDay").innerHTML='<div class="progress-dial" role="img" aria-label="'+percent+' por cento concluído">'+chartTicks(percent)+'<strong><span id="progressNumber">'+percent+'</span><small>%</small></strong></div><div class="progress-copy"><strong>'+done+' de '+items.length+'</strong><span>tarefas concluídas</span><span>'+open+(open===1?' pendente':' pendentes')+'</span></div>';
 $("streak").dataset.count=streak;
 if(ready&&priorStreak!==streak){
  animateCount($("streakNumber"),priorStreak,streak);
  pulse($("streak").querySelector(".flame"),[{transform:"scale(.8)"},{transform:"scale(1.17)"},{transform:"scale(1)"}]);
  $("streak").querySelectorAll(".checked span").forEach((el,i)=>pulse(el,[{transform:"scale(.45)",opacity:.45},{transform:"scale(1)",opacity:1}],{delay:i*35}));
 }
 if(ready&&previous!==percent){
  animateCount($("progressNumber"),previous,percent);
  $("progressDay").querySelectorAll(".filled").forEach((el,i)=>pulse(el,[{opacity:.15},{opacity:1}],{delay:i*10}));
 }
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
let rangeStart=null, selectedRange=null, rangeMonthOffset=0;
const daysInclusive=(from,to)=>Math.round((Date.parse(to+"T00:00:00Z")-Date.parse(from+"T00:00:00Z"))/86400000)+1;
const isInRange=d=>!!selectedRange&&d>=selectedRange.from&&d<=selectedRange.to;
const monthCount=(from,to)=>(+to.slice(0,4)-+from.slice(0,4))*12 + +to.slice(5,7)- +from.slice(5,7)+1;
const clearRange=()=>{rangeStart=null;selectedRange=null;rangeMonthOffset=0;};
function selectMiniDay(d){
 if(!validDate(d))return;
 if(!rangeStart){
  rangeStart=d;mini=d.slice(0,7);miniRender();
  $("miniCalendar").querySelector('[data-mini-day="'+d+'"]')?.focus({preventScroll:true});
  cue("click");return;
 }
 const [from,to]=[rangeStart,d].sort(),length=daysInclusive(from,to);
 selectedRange={from,to,length};rangeStart=null;rangeMonthOffset=0;date=from;mini=d.slice(0,7);
 view=length===1?"day":length<=7?"week":"month";
 $("notice").classList.add("hidden");render();cue("click");
 $("miniCalendar").querySelector('[data-mini-day="'+d+'"]')?.focus({preventScroll:true});
 pulse($("timeline"),[{opacity:.55},{opacity:1}]);
}
function miniRender(){
 $("miniTitle").textContent=monthLabel(mini);
 $("miniStatus").textContent=rangeStart?"De "+shortDate(rangeStart)+" · escolha o fim":selectedRange?shortDate(selectedRange.from)+(selectedRange.length>1?" a "+shortDate(selectedRange.to):""):"Escolha início e fim";
 const first=weekStart(date), last=shift(first,6);
 $("miniCalendar").innerHTML=["S","T","Q","Q","S","S","D"].map(x=>"<span>"+x+"</span>").join("")+monthDates(mini).map(d=>{
  const chosen=rangeStart?d===rangeStart:selectedRange?isInRange(d):date===d;
  const classes=[d.slice(0,7)!==mini?"outside":"",chosen?"mini-selected":"",(!rangeStart&&!selectedRange&&view==="week"&&d>=first&&d<=last)?"picked-week":"",d===today?"is-today":""].filter(Boolean).join(" ");
  return '<button type="button" data-mini-day="'+d+'" aria-label="'+safe(longDate(d))+'" aria-pressed="'+chosen+'"'+(d===today?' aria-current="date"':'')+' class="'+classes+'"><strong>'+ +d.slice(8)+'</strong>'+(entries(d).some(x=>x.start!=null)?'<i aria-hidden="true"></i>':'')+'</button>';
 }).join("");
}
function monthGrid(ym,filtered=false){
 const headers=Array.from({length:7},(_,i)=>'<span class="month-weekday">'+safe(weekday(shift("2026-01-05",i)))+'</span>').join("");
 const dates=monthDates(ym);
 let visible=dates;
 if(filtered){const lastIndex=dates.findLastIndex(d=>d.slice(0,7)===ym);visible=dates.slice(0,Math.ceil((lastIndex+1)/7)*7);}
 return '<div class="month-grid">'+headers+visible.map(d=>{
  if(filtered&&d.slice(0,7)!==ym)return '<div class="month-cell month-other" aria-hidden="true"></div>';
  if(filtered&&!isInRange(d))return '<div class="month-cell month-outside-range"><span aria-hidden="true">'+ +d.slice(8)+'</span></div>';
  const list=entries(d).filter(x=>x.start!=null).sort((a,b)=>a.start-b.start||rankOf(b,d)-rankOf(a,d));
  return '<div class="month-cell '+(d.slice(0,7)!==ym?'outside ':'')+(d===date?'chosen':'')+'" data-drop-date="'+d+'" data-drop="auto"><button class="month-date" type="button" data-day="'+d+'" data-return-day aria-label="Abrir dia '+safe(longDate(d))+'"><strong>'+ +d.slice(8)+'</strong></button>'+
  list.slice(0,3).map(x=>'<button type="button" class="month-event cat-'+theme(x.area)[0]+'" style="'+colorStyle(x.area)+'" data-task="'+safe(x.id)+'" data-return="'+safe(x.id)+'" draggable="false" data-task-date="'+d+'">'+priorityChip(x,d,true)+fmt(x.start)+' '+safe(x.title)+'</button>').join("")+
  (list.length>3?'<button class="month-more" type="button" data-day="'+d+'" data-return-day>+'+(list.length-3)+'</button>':"")+'</div>';
 }).join("")+'</div>';
}
function monthHtml(){
 if(!selectedRange)return monthGrid(date.slice(0,7));
 const total=monthCount(selectedRange.from,selectedRange.to);
 return '<div class="month-range">'+Array.from({length:Math.min(6,total-rangeMonthOffset)},(_,i)=>{
  const ym=monthStep(selectedRange.from.slice(0,7)+"-01",i+rangeMonthOffset).slice(0,7);
  return '<section class="range-month"><h3>'+safe(monthLabel(ym))+'</h3>'+monthGrid(ym,true)+'</section>';
 }).join("")+'</div>';
}
// Lay out each connected set of simultaneous/visually touching blocks in separate lanes.
function weekLanes(items){
 const result=[];let cluster=[],ends=[];
 const finish=()=>{for(const entry of cluster)result.push({...entry,count:ends.length});cluster=[];ends=[];};
 for(const x of [...items].sort((a,b)=>a.start-b.start||b.duration-a.duration)){
  if(cluster.length&&ends.every(end=>end<=x.start))finish();
  let lane=ends.findIndex(end=>end<=x.start);
  if(lane<0)lane=ends.length;
  ends[lane]=x.start+Math.max(27,x.duration);
  cluster.push({x,lane});
 }
 finish();return result;
}
function weekHtml(){
 const first=selectedRange?.from??weekStart(date), dates=Array.from({length:selectedRange?.length??7},(_,i)=>shift(first,i));
 const all=dates.flatMap(d=>entries(d)).filter(x=>x.start!=null);
 const start=Math.min(480,...all.map(x=>Math.floor(x.start/60)*60));
 const slots=Array.from({length:(DAY_END-start)/30},(_,i)=>start+i*30);
 const days=dates.map(d=>{
  const events=weekLanes(entries(d).filter(x=>x.start!=null));
  const width=Math.max(79,...events.map(({count})=>count>1?count*70:79));
  return {d,events,width};
 });
 const columns=days.map(({width})=>"minmax("+width+"px,1fr)").join(" ");
 let html='<div class="week-wrap"><div class="week-grid" style="--week-columns:49px '+columns+';--week-width:'+(49+days.reduce((sum,{width})=>sum+width,0))+'px"><div class="week-times"><div>'+safe(new Date().toLocaleTimeString("en-US",{timeZoneName:"shortOffset"}).split(" ").at(-1))+'</div>'+slots.map(n=>'<span>'+ (n%60===0?fmt(n):'')+'</span>').join("")+'</div>';
 for(const {d,events} of days){
  html+='<div class="week-col"><button class="week-head" type="button" data-day="'+d+'" data-return-day aria-pressed="'+(d===date)+'"><strong>'+ +d.slice(8)+'</strong><small>'+safe(weekday(d))+'</small></button><div class="week-slots">'+
   slots.map(n=>'<div class="week-slot '+(n%60===0?'on-hour':'')+'" data-drop="'+n+'" data-drop-date="'+d+'"></div>').join("")+
   events.map(({x,lane,count})=>{
    const interval=fmt(x.start)+'–'+fmt(x.start+x.duration);
    return '<button class="week-event cat-'+theme(x.area)[0]+(x.done?' finished':'')+'" type="button" data-task="'+safe(x.id)+'" data-return="'+safe(x.id)+'" draggable="false" data-task-date="'+d+'" title="'+safe(x.title+' · '+interval)+'" style="--lane-left:'+(100*lane/count)+'%;--lane-right:'+(100*(count-lane-1)/count)+'%;top:'+((x.start-start)*(26/30))+'px;height:'+Math.max(22,x.duration*(26/30)-2)+'px;'+colorStyle(x.area)+'"><strong>'+safe(x.title)+'</strong><small>'+priorityChip(x,d,true)+interval+'</small></button>';
   }).join("")+'</div></div>';
 }
 return html+'</div></div>';
}
function gaps(start,end){
 const marks=[start];for(let n=(Math.floor(start/30)+1)*30;n<end;n+=30)marks.push(n);
 return '<div class="gap-row"><span class="gap-time">'+fmt(start)+'</span><div class="gap-block" data-drop="'+start+'"><div class="gap-caption"><span>'+fmt(start)+'–'+fmt(end)+' livre</span></div><div class="gap-slots">'+marks.map(n=>'<span data-drop="'+n+'" class="day-drop" title="'+fmt(n)+'">'+fmt(n)+'</span>').join("")+'</div></div></div>';
}
function dayHtml(listed){
 let cur=Math.min(480,listed[0]?.start??480), html="";
 for(let i=0;i<listed.length;){
  const start=listed[i].start;
  if(start-cur>=10)html+=gaps(cur,start);
  let j=i+1,end=start+listed[i].duration;
  while(j<listed.length&&listed[j].start<end){end=Math.max(end,listed[j].start+listed[j].duration);j++;}
  const parallel=j-i>1, cards=listed.slice(i,j).map(x=>row(x,false,date,parallel)).join("");
  html+=parallel?'<section class="parallel-block" aria-label="Tarefas em paralelo, '+fmt(start)+' a '+fmt(end)+'"><span class="gap-time">'+fmt(start)+'</span><div class="parallel-content"><span class="parallel-label">Em paralelo</span><div class="parallel-grid">'+cards+'</div></div></section>':cards;
  cur=Math.max(cur,end);i=j;
 }
 if(cur<DAY_END)html+=gaps(cur,DAY_END);
 return html;
}
function render(){
 window.dispatchEvent(new CustomEvent("personal-plan-date",{detail:date}));
 closeTaskMenu(false);
 activePalette=palette();
 $("voiceBtn").disabled=!ready; $("addBtn").disabled=!ready;
 miniRender();
 $("agendaTitle").textContent=view==="week"?"Sua semana":view==="month"?"Seu mês":"Seu dia";
 $("periodTitle").textContent=selectedRange&&view!=="day"?shortDate(selectedRange.from)+" a "+shortDate(selectedRange.to):view==="week"?shortDate(weekStart(date))+" a "+shortDate(shift(weekStart(date),6)):view==="month"?monthLabel(date.slice(0,7)):longDate(date);
 const paginated=selectedRange&&view==="month"&&monthCount(selectedRange.from,selectedRange.to)>6;
 $("periodPrev").disabled=!!paginated&&rangeMonthOffset===0;
 $("periodNext").disabled=!!paginated&&rangeMonthOffset+6>=monthCount(selectedRange.from,selectedRange.to);
 document.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.view===view)));
 $("daypick").value=date;
 $("days").classList.toggle("hidden",view!=="day");
 $("days").innerHTML=Array.from({length:7},(_,i)=>{const d=shift(weekStart(date),i);return '<button type="button" data-day="'+d+'" aria-label="'+safe(longDate(d))+'" aria-pressed="'+(d===date)+'"><small>'+safe(weekday(d))+'</small><strong>'+ +d.slice(8)+'</strong></button>';}).join("");
 const items=entries(date),questions=db.days[date]?.questions??[];
 const listed=items.filter(x=>x.start!=null).sort((a,b)=>a.start-b.start||rankOf(b,date)-rankOf(a,date));
 overview(listed);
 $("timeline").classList.toggle("noline",view!=="day");
 $("timeline").innerHTML=view==="week"?weekHtml():view==="month"?monthHtml():dayHtml(listed)||'<p class="hint">Nenhum bloco com horário.</p>';
 const backlog=allLoose(true), pendingCount=backlog.filter(({x})=>!x.done).length;
 $("organizeBtn").disabled=!ready;
 updateWakeButton();updateRelocationButton();
 $("queueCount").textContent=pendingCount||"";
 $("backlogCount").textContent=backlog.length;
 $("loose").innerHTML=backlog.map(({x,d})=>row(x,true,d)).join("")||'<p class="hint">Nenhuma tarefa sem horário.</p>';
 $("questionPanel").classList.toggle("hidden",!questions.length);
 $("questions").innerHTML=questions.map(x=>'<div class="task"><span class="tag">?</span><button type="button" class="task-body" data-question="'+safe(x.id)+'">'+safe(x.prompt)+'<small>'+safe(x.raw)+'</small></button></div>').join("");
}
function changeDay(d){if(!validDate(d))return;clearRange();date=d;mini=d.slice(0,7);$("notice").classList.add("hidden");render();}
function navigatePeriod(n){
 if(view==="month"&&selectedRange&&monthCount(selectedRange.from,selectedRange.to)>6){
  const max=Math.floor((monthCount(selectedRange.from,selectedRange.to)-1)/6)*6;
  rangeMonthOffset=Math.max(0,Math.min(max,rangeMonthOffset+n*6));
  mini=monthStep(selectedRange.from.slice(0,7)+"-01",rangeMonthOffset).slice(0,7);render();return;
 }
 changeDay(view==="month"?monthStep(date,n):shift(date,n*(view==="week"?7:1)));
}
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
 const n={...(old??{}),id:old?.id||uid(),title:old?.title||x.text,area:old?.area||chosenArea(x.area),start:x.start??old?.start??null,duration:x.duration??old?.duration??db.dur,due:x.due??old?.due??null,fixed,priority:old?.priority??x.priority,detail:old?.detail||x.raw,origin:opt.origin||old?.origin||null,done:false};
 if(n.start!=null&&(n.duration<1||n.start+n.duration>1440)){addQuestion(d,x,"Qual duração cabe no dia?");return {pending:true}}
 const items=d.items.filter(y=>y.id!==n.id);items.push(n);
 let moves=[];
 if(n.start!=null&&opt.exact)n.manualSlot=true;
 else if(n.start!=null&&n.fixed){const res=resolve(items,n,Math.max(db.end,n.start+n.duration));if(res.error){addQuestion(d,x,res.error);return {pending:true}}moves=res.moves}
 else if(n.start!=null&&items.some(y=>y.id!==n.id&&overlaps(y,n))){addQuestion(d,x,"O horário está ocupado. Qual horário você prefere?");return {pending:true}}
 d.items=items;return {moves,id:n.id};
}
function applyText(){
 if(!ready||errored)return;
 const text=$("transcript").value.trim();
 if(!text){$("recStatus").textContent="Fale ou escreva primeiro.";return;}
 if(text.length>2800){$("recStatus").textContent="Divida a entrada em partes menores.";return;}
 const parsed=parseCapture(text,date).filter(x=>x.text);
 if(!parsed.length){$("recStatus").textContent="Não encontrei uma tarefa. Tente dizer o que precisa fazer.";return;}
 if(inbox().length+parsed.length>200){$("recStatus").textContent="A lateral está cheia. Organize algumas tarefas primeiro.";return;}
 const toOrganize=new Set();
 for(const x of parsed){
  const {organizeNow,...intent}=x, id=uid();
  inbox().push({id,title:x.text.slice(0,180),area:chosenArea(x.area),detail:x.raw,
   duration:Number.isInteger(x.duration)&&x.duration>0&&x.duration<=900?x.duration:db.dur,
   start:null,fixed:false,done:false,priority:!x.priorityExplicit&&x.priority==="medium"&&x.due&&x.due<=date?"high":x.priority,
   due:x.due??null,intent:{...intent,duration:x.duration??null}});
  if(organizeNow)toOrganize.add(id);
 }
 const result=toOrganize.size?scheduleQueue(toOrganize):null;
 save();closePanel($("capture"),{audible:false});$("transcript").value="";render();cue(result?.placed?"drop":"capture");
 $("taskTray").classList.remove("minimized");$("taskTray").parentElement.classList.remove("tray-folded");
 $("trayContent").hidden=false;setRailLabel(false);
 pulse(result?.placed?$("timeline"):$("taskTray"),[{opacity:.65,transform:"translateX(7px)"},{opacity:1,transform:"none"}]);
 if(result)notifyArrangement(result);
}
function agendaEnd(target, preferred, duration, windows, now){
 const lateRequest=Number.isInteger(preferred)&&preferred+duration>db.end ||
  Number.isInteger(windows?.from)&&windows.from+duration>db.end;
 const alreadyLate=target===iso(now)&&now.getHours()*60+now.getMinutes()+duration>db.end;
 return lateRequest||alreadyLate?DAY_END:db.end;
}
function scheduleQueue(only=null, now=new Date()){
 const jobs=allLoose().filter(({x})=>!only||only.has(x.id)).sort((a,b)=>Number(!!b.x.intent?.fixed)-Number(!!a.x.intent?.fixed)||Number(b.x.intent?.start!=null)-Number(a.x.intent?.start!=null)||rankOf(b.x,date)-rankOf(a.x,date)||Number(!!b.x.due)-Number(!!a.x.due));
 let placed=0;
 const moves=[],issues=[], current=iso(now);
 const issue=(x,cause)=>issues.push({name:x.title,cause});
 for(const {x,d} of jobs){
  const intent=x.intent;
  const requested=validDate(intent?.date)?intent.date:d==="inbox"?date:d;
  const target=requested<current&&!intent?.explicitDate&&!intent?.fixed?current:requested;
  const windows=intent?.windows??x.scheduleWindow??null;
  const preferred=Number.isInteger(intent?.start)?intent.start:null, fixed=!!intent?.fixed&&preferred!=null;
  const bounds=planningBounds(target,{windows},agendaEnd(target,preferred,x.duration,windows,now),now);
  if(intent?.invalidAvailability){issue(x,"a faixa de horário está invertida");continue;}
  if(target<current){issue(x,"a data ou o compromisso informado já passou");continue;}
  if(!bounds){issue(x,"não sobrou horário nessa faixa");continue;}
  const existing=entries(target).filter(t=>t.id!==x.id);
  if(intent?.rel){
   const query=norm(intent.rel).split(/\s+/).filter(z=>z.length>=3);
   const matches=existing.filter(t=>t.start!=null&&query.length&&query.every(q=>norm(t.title).split(/\s+/).some(z=>z===q||q.length>=5&&z.startsWith(q.slice(0,4)))));
   if(matches.length!==1){issue(x,matches.length?"há mais de uma tarefa de referência":"a tarefa de referência ainda está sem horário");continue;}
   const anchor=matches[0];
   if(/\bantes\s+d[aeo]/i.test(intent.raw??""))bounds.until=Math.min(bounds.until,anchor.start);
   else bounds.from=Math.max(bounds.from,anchor.start+anchor.duration);
  }
  const occupied=[...existing,...bounds.blocked];
  const fits=(n,items)=>Number.isInteger(n)&&n>=bounds.from&&n+x.duration<=bounds.until&&!items.some(y=>overlaps(y,{start:n,duration:x.duration}));
  let start=preferred;
  if(fixed){
   if(preferred<bounds.from){issue(x,"o horário fixo já passou ou está fora da faixa");continue;}
   if(!fits(preferred,bounds.blocked)){issue(x,"a duração não cabe no horário fixo");continue;}
  }else{
   if(!fits(preferred,occupied))start=space(occupied,x.duration,Math.max(bounds.from,preferred??bounds.from),bounds.until);
   if(start===null&&preferred!=null&&preferred>bounds.from)start=space(occupied,x.duration,bounds.from,bounds.until);
   if(start===null){issue(x,"não há um intervalo livre que caiba a tarefa");continue;}
  }
  const scheduled={...x,start,fixed,scheduleWindow:windows};delete scheduled.intent;delete scheduled.lastSlot;
  if(fixed){
   const parallelConflict=existing.some(t=>overlaps(t,scheduled)&&existing.some(other=>other.id!==t.id&&(t.manualSlot||other.manualSlot)&&overlaps(t,other)));
   if(parallelConflict){issue(x,"esse horário já tem tarefas em paralelo");continue;}
   const candidate=[...existing,scheduled];const res=resolve(candidate,scheduled,bounds.until);
   if(res.error){issue(x,"já existe outro compromisso fixo nesse horário");continue;}
   for(const m of res.moves){
    const t=existing.find(a=>a.id===m.id);if(!t)continue;
    const limits=planningBounds(target,{windows:t.scheduleWindow},agendaEnd(target,t.start,t.duration,t.scheduleWindow,now),now);
    t.start=limits?space([...candidate.filter(a=>a.id!==m.id),...limits.blocked],t.duration,Math.max(limits.from,start+scheduled.duration),limits.until):null;
    moves.push({...m,after:t.start,date:target});
   }
  }
  detach(x.id,d);day(target).items.push(scheduled);placed++;
 }
 return {placed,issues,moves};
}
function notifyArrangement({placed,issues,moves}){
 if(issues.length||moves.length){
  const details=issues.slice(0,3).map(a=>a.name+": "+a.cause+".").join(" ");
  const more=issues.length>3?" Mais "+(issues.length-3)+" na lateral.":"";
  box(details+more+(moves.length?" Reorganizei apenas blocos flexíveis.":""));
 }else if(placed)$("notice").classList.add("hidden");
}
function organizeDay(){
 if(!ready)return;
 if(errored){box("A agenda mudou em outro dispositivo. Recarregue para ver a versão atual antes de tentar de novo.");return;}
 if(!allLoose().length){toast("Nenhuma tarefa pendente sem horário");return;}
 const result=scheduleQueue();
 if(result.placed){save();render();cue("drop");pulse($("timeline"),[{opacity:.67},{opacity:1}]);}
 notifyArrangement(result);
}
function moveNotice(moves){
 if(moves.length===1){undo=moves[0];box(`${undo.title}: ${fmt(undo.before)} → ${undo.after==null?"Sem horário":fmt(undo.after)}. O fixo foi mantido.`,true)}
 else{undo=null;box("Blocos flexíveis reajustados: "+moves.map(m=>m.title+" → "+(m.after==null?"Sem horário":fmt(m.after))).join("; ")+".")}
}
let detailAnchor=null, detailPoint=null;
function positionDetail(){
 const card=$("detail");if(!card.open||!detailAnchor)return;
 if(card.dataset.mode==="new"){
  card.dataset.side="center";
  card.style.left=Math.max(12,Math.floor((innerWidth-card.offsetWidth)/2))+"px";
  card.style.top=Math.max(12,Math.floor((innerHeight-card.offsetHeight)/2))+"px";return;
 }
 const r=detailAnchor.getBoundingClientRect();
 if(r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth){closePanel(card,{audible:false});return;}
 const w=card.offsetWidth,h=card.offsetHeight,g=12, mobile=innerWidth<=650;
 const leftRoom=r.left-g,rightRoom=innerWidth-r.right-g;
 const above=r.top-g,below=innerHeight-r.bottom-g;
 let left,top,side;
 if(!mobile&&(rightRoom>=w||leftRoom>=w)){
  side=(rightRoom>=w&&(leftRoom<w||r.left<innerWidth*.54))?"right":"left";
  left=side==="right"?r.right+8:r.left-w-8;
  top=Math.min(r.top,innerHeight-h-g);
 }else{
  side=(below>=h||(above<h&&below>=above))?"below":"above";
  const cx=detailPoint??((r.left+r.right)/2);
  left=cx-w*.45;top=side==="above"?r.top-h-8:r.bottom+8;
 }
 card.dataset.side=side;card.style.left=Math.round(Math.max(g,Math.min(innerWidth-w-g,left)))+"px";
 card.style.top=Math.round(Math.max(g,Math.min(innerHeight-h-g,top)))+"px";
}
window.addEventListener("resize",positionDetail);
document.addEventListener("scroll",e=>{if(e.target===$("detail")||$("detail").contains(e.target))return;positionDetail();},{capture:true,passive:true});
document.addEventListener("pointerdown",e=>{
 const card=$("detail");if(card.open&&!card.contains(e.target))closePanel(card,{audible:!e.target.closest("[data-task],[data-grab]")});
},{capture:true});
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&$("detail").open){
  e.preventDefault();closePanel($("detail"),{restore:detailAnchor});
 }
});
$("detail").addEventListener("close",()=>{if(!$("detail").open){detailAnchor=null;detailPoint=null;}});
const categoryMarker=a=>'<i class="category-swatch" style="'+colorStyle(a)+'">'+icon(a)+'</i>';
function detail(id,suggest,origin=date,anchor=null,point=null,draft=null){
 const x=draft??task(id,origin);if(!x)return;
 const creating=!!draft;
 const card=$("detail");cancelExit(card);
 card.dataset.mode=creating?"new":"edit";
 card.setAttribute("aria-label",creating?"Adicionar tarefa":"Editor da tarefa");
 const type=x.type??(/\b(call|ligacao|reuniao|chamada)\b/.test(norm(x.title))?"call":"task");
 const areas=Object.keys(palette());if(!areas.includes(x.area))areas.push(x.area);
 const d=x.start!=null?origin:validDate(x.intent?.date)?x.intent.date:validDate(x.lastSlot?.date)?x.lastSlot.date:origin==="inbox"?date:origin;
 const timeValue=x.start!=null?fmt(x.start):suggest!=null?fmt(suggest):"";
 const checked=priorityOf(x,d);
 const options=Object.entries(priorities).map(([key,label])=>'<label class="priority-choice p-'+key+'"><input type="radio" name="taskPriority" value="'+key+'"'+(key===checked?' checked':'')+'><span><i></i>'+label+'</span></label>').join("");
 detailAnchor=anchor??$("agendaTitle");detailPoint=point;
 card.style.cssText=colorStyle(x.area);
 card.innerHTML=`<header class="task-editor-head"><div class="task-editor-badge">${creating?'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>':icon(x.area)}</div><div><p>${creating?"Rotina":x.start==null?"Sem horário":"No calendário"}</p><strong>${creating?"Nova tarefa":"Detalhes da tarefa"}</strong></div><button type="button" class="editor-close" data-close-detail aria-label="Fechar tarefa">×</button></header>
 <div class="task-editor-body">
  <label class="editor-field title-field">Nome<input id="taskTitle" maxlength="180" value="${safe(x.title)}" ${creating?'placeholder="O que você precisa fazer?"':""}></label>
  <div class="editor-row">
   <div class="editor-field"><span>Categoria</span><details id="categoryPick" class="category-picker"><summary aria-label="Escolher categoria"><span id="categorySelected">${categoryMarker(x.area)}${safe(x.area)}</span><i aria-hidden="true">⌄</i></summary><div class="category-options">${areas.map(a=>'<button type="button" data-category-option="'+safe(a)+'" aria-pressed="'+(a===x.area)+'">'+categoryMarker(a)+'<span>'+safe(a)+'</span></button>').join("")}</div></details><input id="taskArea" type="hidden" value="${safe(x.area)}"></div>
   <div class="editor-field"><span>Tipo</span><div id="taskType" class="editor-segment" role="group" aria-label="Tipo de tarefa"><button type="button" data-editor-type="task" aria-pressed="${type!=="call"}">Tarefa</button><button type="button" data-editor-type="call" aria-pressed="${type==="call"}">Call</button></div></div>
  </div>
  <fieldset class="editor-priority"><legend>Prioridade</legend><div>${options}</div></fieldset>
  <div class="editor-row editor-when">
   <label class="editor-field">Data<input id="moveDay" type="date" value="${safe(d)}"></label>
   <label class="editor-field">Hora<input id="moveTime" type="time" value="${timeValue}"></label>
   <label class="editor-field editor-duration">Min<input id="editDuration" aria-label="Duração em minutos" type="number" min="1" max="1440" value="${safe(x.duration)}"></label>
  </div>
  <div class="editor-row">
   <label class="editor-field"><span id="contactTitle">${type==="call"?"Com quem":"Pessoa"}</span><input id="callPerson" maxlength="150" value="${safe(x.callPerson)}" placeholder="Opcional"></label>
   <label class="editor-field"><span id="linkTitle">${type==="call"?"Link ou telefone":"Link ou referência"}</span><input id="callContact" maxlength="300" value="${safe(x.callContact)}" placeholder="Opcional"></label>
  </div>
  <label class="editor-field">Notas<textarea id="taskNotes" rows="2" maxlength="2800" placeholder="O que precisa sair?">${safe(x.detail)}</textarea></label>
  ${x.steps?.length?'<ol class="editor-steps">'+x.steps.map(t=>'<li>'+safe(t)+'</li>').join("")+'</ol>':""}
  <p id="placeError" class="editor-error" role="alert"></p>
 </div>
 <div class="task-editor-foot">${creating?'<span id="addDestination" class="editor-destination">Vai pra lateral</span><button type="button" class="quiet" id="addCancel">Cancelar</button><button type="button" class="primary" id="taskSave">Adicionar tarefa</button>':`<button type="button" class="editor-icon" id="doneBtn" title="${x.done?"Reabrir tarefa":"Marcar como concluída"}" aria-label="${x.done?"Reabrir tarefa":"Marcar como concluída"}">${checkSvg}</button><button type="button" class="quiet editor-loose" id="unplace" ${x.start==null?'disabled':""}>Sem horário</button><button type="button" class="primary" id="taskSave">Salvar</button>`}</div>`;
 let selectedType=type;
 if(!card.open)card.show();
 positionDetail();(creating&&innerWidth>650?$("taskTitle"):card.querySelector("[data-close-detail]")).focus({preventScroll:true});
 if(creating){
  $("addCancel").onclick=()=>closePanel(card,{restore:detailAnchor});
  $("moveTime").oninput=()=>{$("addDestination").textContent=$("moveTime").value?"Vai pro calendário":"Vai pra lateral";};
 }
 card.querySelector("[data-close-detail]").onclick=()=>{closePanel(card,{restore:detailAnchor});};
 card.querySelectorAll("[data-editor-type]").forEach(b=>b.onclick=()=>{
  selectedType=b.dataset.editorType;
  card.querySelectorAll("[data-editor-type]").forEach(v=>v.setAttribute("aria-pressed",String(v===b)));
  $("contactTitle").textContent=selectedType==="call"?"Com quem":"Pessoa";
  $("linkTitle").textContent=selectedType==="call"?"Link ou telefone":"Link ou referência";
 });
 card.querySelectorAll("[data-category-option]").forEach(b=>b.onclick=()=>{
  const area=b.dataset.categoryOption;$("taskArea").value=area;
  $("categorySelected").innerHTML=categoryMarker(area)+safe(area);
  for(const declaration of colorStyle(area).split(";")){const [key,value]=declaration.split(":");card.style.setProperty(key,value);}
  card.querySelector(".task-editor-badge").innerHTML=icon(area);
  card.querySelectorAll("[data-category-option]").forEach(v=>v.setAttribute("aria-pressed",String(v===b)));
  $("categoryPick").open=false;$("categoryPick").querySelector("summary").focus({preventScroll:true});cue("click");
 });
 $("taskSave").onclick=()=>{
  if(!ready||errored)return;
  const name=$("taskTitle").value.trim(),dayValue=$("moveDay").value,n=time($("moveTime").value),duration=+$("editDuration").value;
  const error=msg=>{$("placeError").textContent=msg;};
  if(!name)return error("Escreva um nome para a tarefa.");
  if(!validDate(dayValue))return error("Escolha uma data válida.");
  if(!Number.isInteger(duration)||duration<1||duration>(n==null?900:1440))return error("Confira a duração da tarefa.");
  const patch={title:name,area:$("taskArea").value,type:selectedType,priority:card.querySelector('[name="taskPriority"]:checked').value,duration,
   detail:$("taskNotes").value.trim(),callPerson:$("callPerson").value.trim(),callContact:$("callContact").value.trim()};
  if(creating){
   if(n==null){
    if(inbox().length>=200)return error("A lateral está cheia. Organize algumas tarefas primeiro.");
    inbox().push({...patch,id:uid(),start:null,done:false,fixed:false,intent:{date:dayValue,start:null,duration,ambiguous:false,fixed:false,explicitDate:true}});
   }else{
    if(n+duration>1440)return error("A tarefa precisa terminar no mesmo dia.");
    day(dayValue).items.push({...patch,id:uid(),start:n,done:false,fixed:false,manualSlot:true});
   }
   save();render();closePanel(card,{audible:false});cue(n==null?"capture":"drop");
   if(n==null){$("taskTray").classList.remove("minimized");$("taskTray").parentElement.classList.remove("tray-folded");$("trayContent").hidden=false;setRailLabel(false);}
   toast(n==null?"Tarefa adicionada à lateral":"Tarefa adicionada ao calendário");return;
  }
  if(n!=null){
   if(n===x.start&&dayValue===origin&&duration===x.duration){Object.assign(x,patch);save();render();}
   else{const err=place(id,n,origin,dayValue,{patch,canEditFixed:true,exact:true});if(err)return error(err);}
  }else if(x.start!=null){
   Object.assign(x,patch);if(!returnToLoose(id,origin,dayValue))return;
  }else{
   Object.assign(x,patch);
   if(origin==="inbox"&&x.intent)x.intent.date=dayValue;
   else if(origin!=="inbox"&&dayValue!==origin){detach(id,origin);day(dayValue).items.push(x);}
   save();render();
  }
  closePanel(card);toast("Tarefa salva");
 };
 if(!creating)$("doneBtn").onclick=()=>{closePanel(card,{audible:false});completeTask(id,origin,false,anchor);};
 if(!creating)$("unplace").onclick=()=>{if(returnToLoose(id,origin))closePanel(card,{audible:false});};
}
function returnToLoose(id,origin,target=origin){
 const t=task(id,origin);if(!ready||errored||!t||t.start==null||origin==="inbox")return false;
 undo={id,origin,target,before:t.start,beforeFixed:!!t.fixed,beforeManual:!!t.manualSlot};
 t.lastSlot={date:origin,start:t.start};t.start=null;t.fixed=false;delete t.intent;
 if(target!==origin){detach(id,origin);day(target).items.push(t);}
 const w=document.querySelector(".week-wrap"),scroll=w?[w.scrollLeft,w.scrollTop]:null;
 save();render();
 if(scroll){const nw=document.querySelector(".week-wrap");if(nw){nw.scrollLeft=scroll[0];nw.scrollTop=scroll[1];}}
 $("taskTray").classList.remove("minimized");$("taskTray").parentElement.classList.remove("tray-folded");
 $("trayContent").hidden=false;setRailLabel(false);
 box("Tarefa sem horário.",true);cue("drop");return true;
}
function place(id,n,origin=date,target=date,{patch=null,silent=false,canEditFixed=false,exact=false}={}){
 const t=task(id,origin);
 if(!ready||errored||!t||t.fixed&&!canEditFixed||!validDate(target)||!Number.isInteger(n)||n<0)return "Escolha um dia e um horário livre.";
 const nextDuration=patch?.duration??t.duration;
 if(n+nextDuration>1440)return "A tarefa precisa terminar no mesmo dia.";
 if(!exact&&entries(target).some(x=>x.id!==id&&overlaps(x,{start:n,duration:nextDuration})))return "Esse horário está ocupado. Escolha um intervalo exato na visão de dia ou semana.";
 const before=t.start,intent=t.intent,beforeManual=!!t.manualSlot;
 if(origin!==target){detach(id,origin);day(target).items.push(t);}
 delete t.intent;delete t.lastSlot;
 if(patch)Object.assign(t,patch);
 t.start=n;if(exact)t.manualSlot=true;else delete t.manualSlot;undo={id,origin,target,before,intent,beforeManual};
 const w=document.querySelector(".week-wrap"),scroll=w?[w.scrollLeft,w.scrollTop]:null;
 save();render();if(scroll){const newWeek=document.querySelector(".week-wrap");if(newWeek){newWeek.scrollLeft=scroll[0];newWeek.scrollTop=scroll[1];}}
 if(!silent)cue("drop");
 $("notice").classList.add("hidden");
 return null;
}
function detailQuestion(id){
 question=day().questions.find(x=>x.id===id);if(!question)return;
 const needsEnd=question.prompt.includes("término");
 $("resolve").innerHTML=`<div class="dialog-head"><h2>Resolver pergunta</h2><button class="quiet" data-close="resolve">Fechar</button></div><p>${safe(question.prompt)}</p><p class="hint">${safe(question.raw)}</p><label>${needsEnd?"Horário de término":"Escolher o horário"}<input type="time" id="answerTime"></label><button class="primary" id="answerBtn">Aplicar resposta</button><button class="quiet" id="dismissQuestion">Descartar pergunta</button><p id="selectError" role="alert"></p>`;
 $("resolve").showModal();
 $("dismissQuestion").onclick=()=>{day().questions=day().questions.filter(x=>x.id!==id);closePanel($("resolve"));save();render()};
 $("answerBtn").onclick=()=>{
  const n=time($("answerTime").value);if(n==null){$("selectError").textContent="Escolha um horário.";return}
  const x={...question.x,ambiguous:false};
  if(needsEnd){if(n<=x.start){$("selectError").textContent="O término deve ser depois do início.";return}x.duration=n-x.start}
  else{x.start=n;x.fixed=false}
  day().questions=day().questions.filter(x=>x.id!==id);
  const out=applyParsed(x,{fixed:x.fixed,exact:true});save();render();closePanel($("resolve"));
  if(out.moves?.length)moveNotice(out.moves.map(m=>({...m,date:x.date})));
  else box(out.pending?"O conflito continua; veja a nova pergunta.":"Resposta aplicada.");
 };
}
// A single contextual menu works for day, week, month and the unscheduled tray.
const taskMenu=document.createElement("div");
taskMenu.className="routine-context-menu";taskMenu.hidden=true;
taskMenu.setAttribute("role","menu");taskMenu.setAttribute("aria-label","Ações da tarefa");
taskMenu.innerHTML='<button type="button" role="menuitem" data-task-action="duplicate"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>Duplicar</button><button type="button" role="menuitem" data-task-action="delete"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/></svg>Excluir</button>';
document.body.append(taskMenu);
let taskMenuTarget=null;
function closeTaskMenu(audible=true,restore=false){
 if(!taskMenuTarget)return;
 const {anchor}=taskMenuTarget;taskMenuTarget=null;taskMenu.hidden=true;
 if(audible)cue("close");
 if(restore&&anchor.isConnected)anchor.focus({preventScroll:true});
}
function taskMenuAnchor(el){
 const base=el.closest("[data-task],[data-grab],.task");
 if(!base||!base.closest("#timeline,#loose"))return null;
 return base.matches("[data-task]")?base:base.querySelector("[data-task]");
}
function openTaskMenu(anchor,x,y){
 const id=anchor.dataset.task,origin=anchor.dataset.taskDate||date;
 if(!task(id,origin)||!ready||errored)return;
 closeTaskMenu(false);closePanel($("detail"),{audible:false});
 taskMenuTarget={id,origin,anchor};taskMenu.hidden=false;
 taskMenu.style.left=Math.max(8,Math.min(innerWidth-taskMenu.offsetWidth-8,x))+"px";
 taskMenu.style.top=Math.max(8,Math.min(innerHeight-taskMenu.offsetHeight-8,y))+"px";
 taskMenu.querySelector("button").focus({preventScroll:true});
 pulse(taskMenu,[{opacity:0,transform:"translateY(-3px) scale(.97)"},{opacity:1,transform:"none"}],{duration:145});
 cue("click");
}
document.addEventListener("contextmenu",e=>{
 const anchor=taskMenuAnchor(e.target);if(!anchor)return;
 e.preventDefault();if(!drag?.moved)openTaskMenu(anchor,e.clientX,e.clientY);
});
document.addEventListener("pointerdown",e=>{if(!taskMenu.contains(e.target))closeTaskMenu();},{capture:true});
document.addEventListener("scroll",e=>{if(!taskMenu.contains(e.target))closeTaskMenu(false);},{capture:true,passive:true});
window.addEventListener("resize",()=>closeTaskMenu(false));
document.addEventListener("keydown",e=>{
 if(taskMenuTarget){
  if(e.key==="Escape"||e.key==="Tab"){if(e.key==="Escape")e.preventDefault();closeTaskMenu(true,true);return;}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"||e.key==="Home"||e.key==="End"){
   e.preventDefault();const options=[...taskMenu.querySelectorAll("button")],index=options.indexOf(document.activeElement);
   options[e.key==="Home"?0:e.key==="End"?options.length-1:(index+(e.key==="ArrowDown"?1:-1)+options.length)%options.length].focus();return;
  }
 }
 if(e.key==="ContextMenu"||(e.shiftKey&&e.key==="F10")){
  const anchor=taskMenuAnchor(e.target);if(!anchor)return;
  const r=anchor.getBoundingClientRect();e.preventDefault();openTaskMenu(anchor,r.left,r.bottom);
 }
});
taskMenu.addEventListener("click",e=>{
 const action=e.target.closest("[data-task-action]")?.dataset.taskAction;
 if(!action||!taskMenuTarget||!ready||errored)return;
 const {id,origin}=taskMenuTarget,t=task(id,origin);
 closeTaskMenu(false);if(!t)return;
 const list=origin==="inbox"?inbox():day(origin).items,index=list.findIndex(x=>x.id===id);
 const frame=document.querySelector(".week-wrap"),scroll=frame?[frame.scrollLeft,frame.scrollTop]:null;
 if(action==="duplicate"){
  if(origin==="inbox"&&list.length>=200){toast("A lateral está cheia");cue("error");return;}
  const copy=JSON.parse(JSON.stringify(t));copy.id=uid();copy.done=false;
  if(copy.start!=null)copy.manualSlot=true;
  list.splice(index+1,0,copy);save();render();cue("capture");toast("Tarefa duplicada");
  // The duplicate remains in the same slot or tray and can be dragged or edited normally.
 }else if(action==="delete"){
  undo={kind:"delete",item:t,origin,index};detach(id,origin);save();render();
  box("Tarefa excluída.",true);cue("close");toast("Tarefa excluída");
 }
 if(scroll){const current=document.querySelector(".week-wrap");if(current){current.scrollLeft=scroll[0];current.scrollTop=scroll[1];}}
});
let didDrag=false, scrollFrame=0;
function startDrag(e,b){
 if(e.button!==0||!ready||errored)return;
 const d=b.dataset.taskDate||date,t=task(b.dataset.grab||b.dataset.return,d);if(!t)return;
 const r=b.getBoundingClientRect();
 drag={id:t.id,date:d,startX:e.clientX,startY:e.clientY,ox:e.clientX-r.left,oy:e.clientY-r.top,
  pointer:e.pointerId,moved:false,node:null,source:b,width:r.width,rect:r,returning:!!b.dataset.return};
}
function dropTarget(el,y){
 if(drag?.returning&&el?.closest("#taskTray"))return {point:$("taskTray"),returning:true};
 const point=el?.closest("#timeline [data-drop]");
 if(point)return {point,target:point.dataset.dropDate||date,n:point.dataset.drop==="auto"?"auto":Number(point.dataset.drop)};
 const occupied=el?.closest("#timeline [data-task]");
 if(!occupied)return null;
 const occupiedDate=occupied.dataset.taskDate||date;
 const t=task(occupied.dataset.task,occupiedDate);if(t?.start==null)return null;
 const weekSlots=occupied.closest(".week-slots");
 if(weekSlots){
  const bounds=weekSlots.getBoundingClientRect(), slots=weekSlots.querySelectorAll(".week-slot");
  const slot=slots[Math.max(0,Math.min(slots.length-1,Math.floor((y-bounds.top)/26)))];
  if(slot)return {point:occupied,target:slot.dataset.dropDate,n:Number(slot.dataset.drop)};
 }
 const r=occupied.getBoundingClientRect();
 const relative=Math.max(0,Math.min(.99,(y-r.top)/Math.max(1,r.height)));
 return {point:occupied,target:occupiedDate,n:t.start+Math.floor(relative*t.duration/15)*15};
}
function updateDrag(){
 if(!drag?.moved)return;
 const {clientX,clientY}=drag,pos=dropTarget(document.elementFromPoint(clientX,clientY),clientY);
 const x=Math.max(-16,Math.min(innerWidth-34,clientX-drag.ox)), y=Math.max(0,Math.min(innerHeight-35,clientY-drag.oy));
 drag.node.style.transform=`translate3d(${x}px,${y}px,0) rotate(-1.6deg) scale(1.025)`;
 drag.x=x;drag.y=y;
 if(drag.target&&drag.target!==pos?.point)drag.target.classList.remove("active");
 drag.target=pos?.point;
 if(pos){
  pos.point.classList.add("active");
  drag.node.querySelector(".drag-hint").textContent=pos.returning?"Sem horário":shortDate(pos.target)+(pos.n==="auto"?" · primeiro horário livre":" · "+fmt(pos.n));
 }else drag.node.querySelector(".drag-hint").textContent="";
}
function autoScroll(){
 if(!drag?.moved){scrollFrame=0;return;}
 const {clientX:x,clientY:y}=drag;const week=document.elementFromPoint(x,y)?.closest(".week-wrap");
 if(week){const r=week.getBoundingClientRect();if(y>r.bottom-34)week.scrollTop+=9;else if(y<r.top+34)week.scrollTop-=9;if(x>r.right-26)week.scrollLeft+=9;else if(x<r.left+26)week.scrollLeft-=9;}
 if(y<52)window.scrollBy(0,-9);if(y>innerHeight-58)window.scrollBy(0,9);
 updateDrag();scrollFrame=requestAnimationFrame(autoScroll);
}
document.addEventListener("pointerdown",e=>{
 didDrag=false;if(e.target.closest("[data-complete]"))return;const b=e.target.closest("[data-grab],[data-return]");if(b)startDrag(e,b);
});
document.addEventListener("pointermove",e=>{
 if(!drag||e.pointerId!==drag.pointer)return;
 if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<7)return;
 if(!drag.moved){
  drag.moved=true;drag.source.setPointerCapture(e.pointerId);
  drag.node=document.createElement("div");drag.node.className="drag-card";drag.node.setAttribute("aria-hidden","true");
  const t=task(drag.id,drag.date);
  drag.node.innerHTML='<span class="task-icon">'+icon(t.area)+'</span><span><strong>'+safe(t.title)+'</strong><small>'+safe(t.area)+'</small>'+priorityChip(t,date)+'</span><span class="drag-hint"></span>';
  drag.node.style.cssText=colorStyle(t.area);drag.width=Math.max(126,Math.min(drag.width,300));drag.node.style.width=drag.width+"px";
  drag.ox=Math.min(drag.ox,105);
  drag.source.classList.add("drag-origin");document.body.append(drag.node);cue("pickup");
 }
 e.preventDefault();drag.clientX=e.clientX;drag.clientY=e.clientY;
 updateDrag();if(!scrollFrame)scrollFrame=requestAnimationFrame(autoScroll);
},{passive:false});
function settle(d,element,ok){
 const r=element?.getBoundingClientRect()??d.rect;
 const end=`translate3d(${r.left}px,${r.top}px,0)`;
 const anim=pulse(d.node,[{transform:d.node.style.transform,opacity:1},
  {transform:end+" scale("+Math.min(1,r.width/d.width)+")",opacity:0}],{duration:ok?225:185});
 if(anim)anim.finished.catch(()=>{}).finally(()=>d.node.remove());else d.node.remove();
 d.source.classList.remove("drag-origin");
 if(ok&&element)pulse(element,[{transform:"scale(.95)",filter:"brightness(1.09)"},{transform:"scale(1)",filter:"brightness(1)"}],{delay:120});
}
function endDrag(e,cancel=false){
 if(!drag||e.pointerId!==drag.pointer)return;
 const d=drag, under=cancel?null:document.elementFromPoint(e.clientX,e.clientY);
 const pos=under?dropTarget(under,e.clientY):null;drag=null;cancelAnimationFrame(scrollFrame);scrollFrame=0;
 if(!d.moved)return;
 didDrag=true;setTimeout(()=>didDrag=false,280);d.target?.classList.remove("active");
 if(pos?.returning){
  const ok=returnToLoose(d.id,d.date);
  const target=$("loose").querySelector('[data-grab="'+CSS.escape(d.id)+'"],[data-task="'+CSS.escape(d.id)+'"]');
  settle(d,target??d.source,ok);return;
 }
 const t=task(d.id,d.date);
 if(!pos||!t){settle(d,d.source,false);return;}
 const candidates=pos.n==="auto"?entries(pos.target).filter(x=>x.id!==d.id):null;
 const n=candidates?space(candidates,t.duration,t.start??480,db.end)??space(candidates,t.duration,480,db.end):pos.n;
 if(n==null){settle(d,d.source,false);box("Não há espaço livre nesse dia.");cue("error");return;}
 if(d.returning&&n===t.start&&d.date===pos.target){settle(d,d.source,false);return;}
 const err=place(d.id,n,d.date,pos.target,{silent:true,canEditFixed:d.returning,exact:pos.n!=="auto"});
 if(err){settle(d,d.source,false);box(err);cue("error");return;}
 const target=$("timeline").querySelector('[data-task="'+CSS.escape(d.id)+'"]');
 settle(d,target,true);cue("drop");if(d.returning)toast("Horário atualizado · "+fmt(n));
}
document.addEventListener("pointerup",e=>endDrag(e));
document.addEventListener("pointercancel",e=>endDrag(e,true));
document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(didDrag&&(b.closest("#timeline")||b.closest("[data-grab]")))return;
 if(b.dataset.miniDay){selectMiniDay(b.dataset.miniDay);return;}
 if(b.dataset.view){clearRange();view=b.dataset.view;render();cue("click");pulse($("timeline"),[{opacity:.35,transform:"translateY(5px)"},{opacity:1,transform:"translateY(0)"}]);}
 if(b.dataset.day){if(b.hasAttribute("data-return-day"))view="day";changeDay(b.dataset.day);cue("click");pulse($("timeline"),[{opacity:.55},{opacity:1}]);}
 if(b.dataset.complete){completeTask(b.dataset.complete,b.dataset.taskDate||date,true,b);return;}
 if(b.dataset.task){detail(b.dataset.task,null,b.dataset.taskDate||date,b,e.detail?e.clientX:null);cue("click");}
 if(b.dataset.grab){detail(b.dataset.grab,null,b.dataset.taskDate||date,b,e.detail?e.clientX:null);cue("click");}
 if(b.dataset.question)detailQuestion(b.dataset.question);
 if(b.dataset.close)closePanel($(b.dataset.close));
});
$("monthPrev").onclick=()=>{mini=monthStep(mini+"-01",-1).slice(0,7);miniRender();};
$("monthNext").onclick=()=>{mini=monthStep(mini+"-01",1).slice(0,7);miniRender();};
$("periodPrev").onclick=()=>navigatePeriod(-1);
$("periodNext").onclick=()=>navigatePeriod(1);
$("daypick").onchange=e=>{if(e.target.value){view="day";changeDay(e.target.value);}};
$("todayBtn").onclick=()=>{view="day";changeDay(iso(new Date()));};
function setRailLabel(minimized){
 $("railToggle").textContent=minimized?"‹":"›";
 $("railToggle").setAttribute("aria-expanded",String(!minimized));
 $("railToggle").setAttribute("aria-label",minimized?"Expandir tarefas":"Minimizar tarefas");
 $("railToggle").title=$("railToggle").getAttribute("aria-label");
}
let trayExit=null;
$("railToggle").onclick=()=>{
 const pane=$("taskTray"),content=$("trayContent"),minimized=pane.classList.contains("minimized");
 if(trayExit){trayExit.cancel();trayExit=null;cue("click");return;}
 if(minimized){
  pane.classList.remove("minimized");pane.parentElement.classList.remove("tray-folded");
  content.hidden=false;setRailLabel(false);cue("click");pulse(content,[{opacity:.2,transform:"translateX(5px)"},{opacity:1,transform:"none"}]);return;
 }
 cue("close");const finish=()=>{pane.classList.add("minimized");pane.parentElement.classList.add("tray-folded");content.hidden=true;setRailLabel(true);};
 trayExit=pulse(content,[{opacity:1,transform:"none"},{opacity:0,transform:"translateX(7px)"}],{duration:135,fill:"forwards"});
 if(!trayExit){finish();return;}
 const own=trayExit;own.finished.then(()=>{if(trayExit!==own)return;trayExit=null;finish();own.cancel();}).catch(()=>{});
};

function updateWakeButton(){
 const btn=$("wakeBtn");if(!btn)return;
 const cancelling=$("cancelWakeBtn"),applied=!!db.days?.[iso(new Date())]?.wakeRoutine;
 const busy=!!wakePending||!!cancelWakePending||saving||!!pending;
 btn.disabled=!ready||errored||busy||!wakeTemplate;
 if(cancelling){cancelling.hidden=!applied;cancelling.disabled=!ready||errored||busy;cancelling.setAttribute("aria-busy",String(!!cancelWakePending));}
 btn.setAttribute("aria-busy",String(!!wakePending));
 btn.title=!wakeTemplate?"Rotina padrão indisponível":db.days?.[iso(new Date())]?.wakeRoutine?"Rotina de hoje já criada":"Adicionar a rotina de hoje";
}
let wakeDialogDate=null;
function selectedLunch(){return document.querySelector('input[name="wakeLunch"]:checked')?.value||"normal";}
function updateWakePreview(){
 const options=$("wakeLunchOptions"),preview=$("wakePlanPreview");
 options.hidden=wakeTemplate?.version!==3;preview.hidden=true;
 if(options.hidden)return;
 const from=parseWakeTime($("wakeTime").value);
 for(const [choice,id] of [["early","wakeLunchEarly"],["normal","wakeLunchNormal"],["late","wakeLunchLate"]]){
  const plan=from===null?null:adaptivePlan(wakeTemplate,from,choice);
  $(id).textContent=plan?(plan.lunchAt===null?"Sem horário":fmt(plan.lunchAt)):"—";
 }
 if(from===null)return;
 const plan=adaptivePlan(wakeTemplate,from,selectedLunch()),breakfast=plan.plans.find(p=>p.spec.key===wakeTemplate.adaptive.breakfast.key);
 preview.hidden=false;
 const summary=document.createElement("div"),caption=document.createElement("strong");
 caption.textContent="Prévia do seu dia";summary.append(caption);
 const food=document.createElement("span");food.textContent=breakfast?"Café da manhã "+fmt(breakfast.start)+" · almoço "+(plan.lunchAt===null?"sem horário":fmt(plan.lunchAt)):"Almoço "+(plan.lunchAt===null?"sem horário":fmt(plan.lunchAt))+" · sem café da manhã completo";summary.append(food);
 const water=document.createElement("span");water.textContent="Água: "+plan.waterScheduled.toLocaleString("pt-BR")+" de "+plan.waterTotal.toLocaleString("pt-BR")+" ml com horário";summary.append(water);
 if(plan.waterScheduled<plan.waterTotal){const note=document.createElement("small");note.textContent="O restante fica sem horário para ajuste; não é preciso compensar de uma vez.";summary.append(note);}
 preview.replaceChildren(summary);
}
function openWakeDialog(){
 if(!ready||errored||wakePending||cancelWakePending||saving||pending||!wakeTemplate)return;
 const now=new Date();today=iso(now);
 if(db.days?.[today]?.wakeRoutine){view="day";changeDay(today);toast("A rotina de hoje já foi criada. Para refazer, use Cancelar Acordei.");cue("click");return;}
 const panel=$("wakeDialog");
 if(panel.open)return;
 cancelExit(panel);wakeDialogDate=today;
 $("wakeTime").value="";$("wakeTime").setCustomValidity("");
 document.querySelector('input[name="wakeLunch"][value="normal"]').checked=true;updateWakePreview();
 panel.showModal();cue("click");
}
function wakeUp(event){
 event.preventDefault();
 const panel=$("wakeDialog");
 if(!panel.open||closingPanels.has(panel)||!ready||errored||wakePending||cancelWakePending||saving||pending||!wakeTemplate)return;
 const now=new Date();
 if(wakeDialogDate!==iso(now)){closePanel(panel,{restore:$("wakeBtn")});toast("O dia mudou. Abra Acordei novamente.");return;}
 const wakeTime=$("wakeTime");
 if(parseWakeTime(wakeTime.value)===null){wakeTime.setCustomValidity("Informe um horário válido.");wakeTime.reportValidity();return;}
 const result=applyWakeRoutine(db,wakeTemplate,now,wakeTime.value,selectedLunch());
 closePanel(panel,{restore:$("wakeBtn"),audible:false});
 today=result.date;view="day";
 if(result.alreadyApplied){changeDay(today);toast("A rotina de hoje já foi criada. Para refazer, use Cancelar Acordei.");cue("click");return;}
 db=result.state;wakePending=result;
 changeDay(today);
 if(result.unscheduled){
  $("taskTray").classList.remove("minimized");$("taskTray").parentElement.classList.remove("tray-folded");
  $("trayContent").hidden=false;setRailLabel(false);
 }
 updateWakeButton();toast("Organizando e salvando sua rotina…");cue("click");save();
}

function cancelWakeUp(){
 if(!ready||errored||saving||pending||wakePending||cancelWakePending)return;
 const result=cancelWakeRoutine(db,iso(new Date()));
 if(!result.cancelled)return;
 if(!window.confirm(`Cancelar o Acordei de hoje? Serão removidas ${result.removed} tarefas não concluídas geradas por esse botão. Tarefas concluídas e tarefas manuais serão mantidas.`))return;
 db=result.state;cancelWakePending=result;undo=null;
 render();toast("Cancelando e salvando sua rotina…");cue("click");save();
}
function updateRelocationButton(){
 const btn=$("relocateOverdueBtn");if(!btn)return;
 btn.disabled=!ready||errored||saving||!!pending||!!relocationPending;
 btn.setAttribute("aria-busy",String(!!relocationPending));
 btn.title=date<iso(new Date())?"Antes de "+date.split("-").reverse().join("/"):"Tarefas não concluídas com horário anterior a agora";
}
function relocatePastTasks(){
 if(!ready||errored||saving||pending||relocationPending)return;
 const result=relocateOverdue(db,date);
 if(!result.count){toast(relocationToast(0));cue("click");return;}
 db=result.state;relocationPending=result;undo=null;
 render();
 $("taskTray").classList.remove("minimized");$("taskTray").parentElement.classList.remove("tray-folded");
 $("trayContent").hidden=false;setRailLabel(false);
 $("notice").classList.add("hidden");
 updateRelocationButton();cue("click");save();
}

$("organizeBtn").onclick=organizeDay;
$("relocateOverdueBtn").onclick=relocatePastTasks;
$("wakeBtn").onclick=openWakeDialog;
$("wakeForm").addEventListener("submit",wakeUp);
$("wakeTime").addEventListener("input",()=>{$("wakeTime").setCustomValidity("");updateWakePreview();});
$("wakeLunchOptions").addEventListener("change",updateWakePreview);
$("wakeDialogCancel").onclick=$("wakeDialogClose").onclick=()=>closePanel($("wakeDialog"),{restore:$("wakeBtn")});
$("wakeDialog").addEventListener("close",()=>{wakeDialogDate=null;});
$("cancelWakeBtn").onclick=cancelWakeUp;
const openCapture=()=>{if(!ready||errored)return;$("recStatus").textContent="";$("capture").showModal();cue("click");};
$("voiceBtn").onclick=openCapture;
$("addBtn").onclick=()=>{
 if(!ready||errored)return;
 const area=chosenArea("Pessoal");
 detail(null,null,date,$("addBtn"),null,{title:"",area,type:"task",start:null,duration:db.dur,priority:"medium",done:false,fixed:false});cue("click");
};
$("capClose").onclick=()=>closePanel($("capture"));
$("capture").addEventListener("close",()=>{if(rec){killed=true;rec.abort();rec=null;$("record").textContent="Iniciar microfone"}});
$("apply").onclick=()=>{if(!rec)applyText();else {rec.stop();$("recStatus").textContent="Finalizando a transcrição…"}};
$("record").onclick=()=>{
 if(rec){rec.stop();return}
 const Voice=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Voice){$("recStatus").textContent="Microfone não disponível nesta página. Use o campo de texto.";return}
 killed=false;liveSpeech="";const mic=new Voice();rec=mic;mic.lang="pt-BR";mic.continuous=true;mic.interimResults=true;
 mic.onstart=()=>{$("record").textContent="Parar e enviar";$("recStatus").textContent="Ouvindo…"};
 mic.onresult=e=>{liveSpeech=Array.from(e.results).map(r=>r[0]?.transcript??"").join(" ");$("transcript").value=liveSpeech};
 mic.onerror=()=>{killed=true;$("recStatus").textContent="O microfone não transcreveu. Você pode usar o texto."};
 mic.onend=()=>{rec=null;$("record").textContent="Iniciar microfone";if(!killed&&liveSpeech.trim()&&$("capture").open)applyText()};
 try{mic.start()}catch{rec=null;$("recStatus").textContent="Não consegui abrir o microfone. Você pode digitar."}
};
render();void loadState();
