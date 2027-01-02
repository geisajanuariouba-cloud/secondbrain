// Generic scheduler for the authenticated opt-in adaptive routine.
// Actual personal task labels, timing preferences and volumes are server supplied.
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const text=(v,max)=>typeof v==="string"&&v.trim()&&v.length<=max;
const spec=s=>s&&text(s.key,40)&&/^[a-z0-9_-]+$/.test(s.key)&&text(s.title,180)&&text(s.area,40)&&integer(s.duration,1,180);
const choiceNames=["early","normal","late"];
const afterLunchInterval=t=>t.afterLunchInterval??240;
export function validateOpeningConfig(o,baseKeys=[]){
 if(!o||o.version!==1||![o.first,o.beforeMeal,o.early].every(spec))return false;
 if(o.night!==undefined&&!spec(o.night))return false;
 const keys=[...baseKeys,o.first.key,o.beforeMeal.key,o.early.key,...(o.night?[o.night.key]:[])];
 return keys.length===new Set(keys).size;
}
export function validateAdaptiveConfig(a,morning,baseKeys){
 if(!a||a.version!==3||!integer(a.coffeeIndex,1,morning.length-1)||!integer(a.brushIndex,1,morning.length-1)||a.coffeeIndex===a.brushIndex||!text(a.coffeeTitle,180)||!integer(a.coffeeDuration,1,60))return false;
 if(!["breakfast","morningSnack","afternoonSnack","dinner","eveningSnack"].every(k=>spec(a[k])))return false;
 const t=a.timing,w=a.water;
 if(!t||!integer(t.breakfastDelay,15,180)||!integer(t.breakfastLatest,60,720)||!integer(t.fruitLatest,t.breakfastLatest,840)||!integer(t.mealInterval,60,360)||!integer(afterLunchInterval(t),60,360)||!integer(t.snackMinGap,15,180)||!integer(t.latestMealEnd,720,1440)||
 !t.lunch||!t.lateWakeDelay||!choiceNames.every(k=>integer(t.lunch[k],360,1080)&&integer(t.lateWakeDelay[k],30,240))||
 !(t.lunch.early<=t.lunch.normal&&t.lunch.normal<=t.lunch.late&&t.lateWakeDelay.early<=t.lateWakeDelay.normal&&t.lateWakeDelay.normal<=t.lateWakeDelay.late)) return false;
 if(!w||!text(w.title,80)||!text(w.area,40)||!integer(w.duration,1,10)||!integer(w.minGap,30,180)||!integer(w.cutoff,720,1439)||!Array.isArray(w.portions)||!Array.isArray(w.offsets)||w.portions.length<2||w.portions.length>12||w.offsets.length!==w.portions.length||
 !w.portions.every(v=>integer(v,50,750))||w.portions.reduce((x,y)=>x+y,0)>4000||w.offsets[0]!==0||!w.offsets.every((v,i)=>integer(v,0,1080)&&(i===0||v-w.offsets[i-1]>=w.minGap)))return false;
 const keys=[...baseKeys,...["breakfast","morningSnack","afternoonSnack","dinner","eveningSnack"].map(k=>a[k].key),...w.portions.map((_,i)=>"water-"+(i+1))];
 return keys.length===new Set(keys).size&&(a.opening===undefined||validateOpeningConfig(a.opening,keys));
}
const slot=(spec,start,phase,detail="",priority="medium")=>({spec,start:start!==null&&start+spec.duration<=1440?start:null,fixed:phase==="meal"&&start!==null,phase,detail,priority});
const timeFits=(start,duration,end=1440)=>start!==null&&start>=0&&start+duration<=end;
const fit=(start,duration,limit,occupied)=>{
 let cursor=start;
 for(const p of occupied.filter(p=>p.start!==null).sort((a,b)=>a.start-b.start)){
  if(cursor+duration<=p.start)break;
  if(cursor<p.start+p.spec.duration&&cursor+duration>p.start)cursor=p.start+p.spec.duration;
 }
 return cursor+duration<=limit?cursor:null;
};
export function adaptivePlan(template,from,choice="normal"){
 const a=template.adaptive,t=a.timing,w=a.water;
 if(!choiceNames.includes(choice))throw Error("Escolha de almoço inválida");
 const evening=a.opening?.night?[a.opening.night,...template.evening]:template.evening;
 const nightStart=1440-evening.reduce((n,s)=>n+s.duration,0),mealLimit=Math.min(t.latestMealEnd,nightStart);
 const breakfastAt=from+t.breakfastDelay;
 const hasBreakfast=breakfastAt<=t.breakfastLatest&&timeFits(breakfastAt,a.breakfast.duration,mealLimit);
 const baseLunch=hasBreakfast?t.lunch[choice]:from+t.lateWakeDelay[choice];
 const lunchStart=Math.max(baseLunch,hasBreakfast?breakfastAt+a.breakfast.duration+t.snackMinGap:from);
 const lunchAt=timeFits(lunchStart,template.fixed.duration,mealLimit)?lunchStart:null;
 // The owner may configure a private first-priority task. Preserve its exact
 // wake time and place water, existing prayer, and optional opening activities afterward.
 const opening=a.opening,first=template.morning[0];
 const workEnd=from+(opening?.first.duration??0);
 const waterFrom=opening?workEnd:from;
 const openingStart=opening&&timeFits(from,opening.first.duration)?from:null;
 const firstAt=opening?workEnd+w.duration:from;
 const firstStart=timeFits(firstAt,first.duration)?firstAt:null;
 const coffee={...template.morning[a.coffeeIndex],title:a.coffeeTitle,duration:a.coffeeDuration};
 const mealAnchor=Math.min(mealLimit,hasBreakfast?breakfastAt:mealLimit,lunchAt??mealLimit);
 let coffeeAt=firstAt+first.duration;
 const plans=[];
 if(opening)plans.push(slot(opening.first,openingStart,"morning","", "now"));
 plans.push(slot(first,firstStart,"morning"));
 if(opening){
  // Optional personal activity reminder; don't compress/delay a meal to fit it.
  const optional=opening.beforeMeal;
  const optionalAt=timeFits(coffeeAt,optional.duration+coffee.duration,mealAnchor)?coffeeAt:null;
  plans.push(slot(optional,optionalAt,"morning",optionalAt===null?"Sem janela antes da refeição. Pule o lembrete, sem adiar a alimentação.":"Atividade opcional; não precisa permanecer em jejum. Pule se sentir desconforto."));
  if(optionalAt!==null)coffeeAt+=optional.duration;
  const earlyAt=timeFits(coffeeAt,opening.early.duration+coffee.duration,mealAnchor)?coffeeAt:null;
  if(earlyAt!==null){plans.push(slot(opening.early,earlyAt,"morning"));coffeeAt+=opening.early.duration;}
 }
 const coffeeStart=timeFits(coffeeAt,coffee.duration,mealAnchor)?coffeeAt:null;
 const brush=template.morning[a.brushIndex],brushAt=hasBreakfast?breakfastAt+a.breakfast.duration:(coffeeStart===null?null:coffeeStart+coffee.duration);
 plans.push(slot(coffee,coffeeStart,"meal"),slot(brush,timeFits(brushAt,brush.duration)?brushAt:null,"meal"));
 if(hasBreakfast) {
   plans.push(slot(a.breakfast,breakfastAt,"meal"));
   const fruitAt=Math.min(breakfastAt+t.mealInterval,t.fruitLatest,lunchAt===null?t.fruitLatest:lunchAt-a.morningSnack.duration-t.snackMinGap);
   if(fruitAt>=breakfastAt+a.breakfast.duration+t.snackMinGap&&timeFits(fruitAt,a.morningSnack.duration,mealLimit))plans.push(slot(a.morningSnack,fruitAt,"meal"));
 }
 plans.push(slot(template.fixed,lunchAt,"meal",lunchAt===null?"A refeição não cabe no período restante; ajuste o horário se for necessário.":""));
 if(lunchAt!==null) {
  for(const [i,s] of [a.afternoonSnack,a.dinner].entries()){
   const at=lunchAt+(i+1)*afterLunchInterval(t);
   if(timeFits(at,s.duration,mealLimit))plans.push(slot(s,at,"meal"));
  }
 }
 // Scale gentle reminders to the remaining portion of the day without compressing
 // them below their minimum gap. Unavailable reminders are left unscheduled.
 const lastOffset=w.offsets.at(-1),available=Math.max(0,Math.min(lastOffset,w.cutoff-waterFrom,1440-waterFrom-w.duration));
 let prev=-w.minGap;
 for(let i=0;i<w.portions.length;i++){
  const elapsed=i===0?0:Math.max(prev+w.minGap,Math.round(w.offsets[i]*available/lastOffset));
  prev=elapsed;
  const volume=w.portions[i],start=elapsed<=available&&waterFrom<=w.cutoff&&timeFits(waterFrom+elapsed,w.duration)?waterFrom+elapsed:null;
  const waterSpec={key:"water-"+(i+1),title:w.title+" · "+volume+" ml",area:w.area,duration:w.duration};
  plans.push(slot(waterSpec,start,"water",start===null?"Sem janela suficiente hoje: não compense de uma vez; ajuste conforme sua necessidade.":"Lembrete de hidratação; conclua somente quando beber."));
 }
 // Non-meal morning steps preserve their order and fit around the planned anchors.
 // Existing commitments are not used as constraints, preserving the exact-wake rule.
 let cursor=firstAt+first.duration;
 if(opening&&!plans.some(p=>p.spec.key===opening.early.key)){
  const at=fit(cursor,opening.early.duration,nightStart,plans);
  plans.push(slot(opening.early,at,"morning"));
  if(at!==null)cursor=at+opening.early.duration;
 }
 for(let i=1;i<template.morning.length;i++){
   if(i===a.coffeeIndex||i===a.brushIndex)continue;
   const task=template.morning[i];
   const occupied=plans.filter(p=>p.spec.key!==first.key);
   const at=fit(cursor,task.duration,nightStart,occupied);
   plans.push(slot(task,at,"morning"));
   if(at!==null)cursor=at+task.duration;
 }
 let at=nightStart;
 for(const task of evening){plans.push(slot(task,at>=from?at:null,"evening"));at+=task.duration;}
 return {plans:plans.sort((a,b)=>(a.start??1440)-(b.start??1440)),hasBreakfast,lunchAt,waterTotal:w.portions.reduce((a,b)=>a+b,0),waterScheduled:plans.filter(p=>p.phase==="water"&&p.start!==null).reduce((n,p)=>n+w.portions[Number(p.spec.key.split("-").at(-1))-1],0)};
}
