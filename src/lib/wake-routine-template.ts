import { validateAdaptiveConfig, validateOpeningConfig } from "../../public/rotina-ui/wake-adaptive.mjs";
const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
type RoutineSpec={key:string;title:string;area:string;duration:number};
const valid=(s:unknown):s is RoutineSpec=>record(s)&&
  typeof s.key==="string"&&/^[a-z0-9_-]{1,40}$/.test(s.key)&&
  typeof s.title==="string"&&s.title.trim().length>0&&s.title.length<=180&&
  typeof s.area==="string"&&s.area.trim().length>0&&s.area.length<=40&&
  Number.isInteger(s.duration)&&Number(s.duration)>=1&&Number(s.duration)<=180;
const clean=({key,title,area,duration}:RoutineSpec)=>({key,title,area,duration});
function insert(items:RoutineSpec[],addon:unknown):RoutineSpec[]|null{
  if(!record(addon)||!Number.isInteger(addon.afterIndex)||Number(addon.afterIndex)<0||
     Number(addon.afterIndex)>=items.length||!valid(addon.task))return null;
  const result=items.map(clean);
  result.splice(Number(addon.afterIndex)+1,0,clean(addon.task));
  return result;
}
// Owner's original private template is kept intact. The versioned private
// addon adds slots without copying either configuration into public assets.
export function wakeTemplateFor(userId: string, raw: string | undefined, addonRaw: string | undefined, titleOverridesRaw?: string, adaptiveRaw?:string, openingRaw?:string) {
  try {
    const config: unknown = JSON.parse(raw ?? "null");
    const addon:unknown=JSON.parse(addonRaw??"null");
    if (!record(config) || config.ownerId !== userId || !record(config.template) ||
        !record(addon)||addon.version!==2||!record(addon.fixed))return null;
    const {morning,evening}=config.template;
    if (!Array.isArray(morning)||morning.length!==6||!morning.every(valid)||
        !Array.isArray(evening)||evening.length!==4||!evening.every(valid)) return null;
    const morningV2=insert(morning,addon.morning),eveningV2=insert(evening,addon.evening);
    const {start,task}=addon.fixed;
    if(!morningV2||!eveningV2||!valid(task)||!Number.isInteger(start)||Number(start)<0||Number(start)+task.duration>1440)return null;
    // The optional private title override never changes keys, slots or durations.
    // Ignore malformed optional configuration, preserving the base routine.
    if (titleOverridesRaw) {
      try {
        const override: unknown = JSON.parse(titleOverridesRaw);
        if (record(override) && typeof override.morningFirstTitle === "string") {
          const candidate = {...morningV2[0], title:override.morningFirstTitle.trim()};
          if (valid(candidate)) morningV2[0] = clean(candidate);
        }
      } catch { /* preserve the configured title */ }
    }
    const all=[...morningV2,task,...eveningV2];
    if(new Set(all.map(s=>s.key)).size!==13)return null;
    const base={version:2,morning:morningV2,fixed:{...clean(task),start:Number(start)},evening:eveningV2};
    if(adaptiveRaw){
      try {
        const a=JSON.parse(adaptiveRaw);
        if(validateAdaptiveConfig(a,morningV2,all.map(x=>x.key))){
          const t=a.timing,w=a.water;
          let opening:unknown=null;try{opening=JSON.parse(openingRaw??"null");}catch{/* ignore invalid optional opening */}
          const optional=record(opening)&&validateOpeningConfig(opening,[...all.map(x=>x.key),a.breakfast.key,a.morningSnack.key,a.afternoonSnack.key,a.dinner.key,a.eveningSnack.key,...w.portions.map((_:unknown,i:number)=>"water-"+(i+1))])&&valid(opening.first)&&valid(opening.beforeMeal)&&valid(opening.early)&&(opening.night===undefined||valid(opening.night))?{opening:{version:1,first:clean(opening.first),beforeMeal:clean(opening.beforeMeal),early:clean(opening.early),...(valid(opening.night)?{night:clean(opening.night)}:{})}}:{};
          const adaptive={...optional,version:3,coffeeIndex:a.coffeeIndex,brushIndex:a.brushIndex,coffeeTitle:a.coffeeTitle,coffeeDuration:a.coffeeDuration,
            breakfast:clean(a.breakfast),morningSnack:clean(a.morningSnack),afternoonSnack:clean(a.afternoonSnack),dinner:clean(a.dinner),eveningSnack:clean(a.eveningSnack),
            timing:{breakfastDelay:t.breakfastDelay,breakfastLatest:t.breakfastLatest,fruitLatest:t.fruitLatest,mealInterval:t.mealInterval,afterLunchInterval:t.afterLunchInterval??240,snackMinGap:t.snackMinGap,latestMealEnd:t.latestMealEnd,
              lunch:{early:t.lunch.early,normal:t.lunch.normal,late:t.lunch.late},lateWakeDelay:{early:t.lateWakeDelay.early,normal:t.lateWakeDelay.normal,late:t.lateWakeDelay.late}},
            water:{title:w.title,area:w.area,duration:w.duration,minGap:w.minGap,cutoff:w.cutoff,portions:w.portions,offsets:w.offsets}};
          return {...base,version:3,adaptive};
        }
      } catch { /* preserve previous valid routine when optional config is invalid */ }
    }
    return base;
  } catch {return null;}
}

export function validWakeRoutine(v: unknown) {
  if (v === undefined) return true;
  if (!record(v) || (v.version !== 1 && v.version !== 2 && v.version!==3) || typeof v.appliedAt !== "string" ||
    v.appliedAt.length > 35 || !Number.isFinite(Date.parse(v.appliedAt))) return false;
  const total=v.version===3?Number(v.plannedCount):v.version===2?13:10;
  if(v.version===3&&(!Number.isInteger(v.plannedCount)||total<13||total>35||typeof v.wakeTime!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.wakeTime)||!["early","normal","late"].includes(String(v.lunchChoice))))return false;
  const counts = [v.createdCount,v.scheduledCount,v.unscheduledCount,v.existingCount];
  return counts.every(n=>Number.isInteger(n)&&Number(n)>=0&&Number(n)<=total) &&
    Number(v.scheduledCount)+Number(v.unscheduledCount)===Number(v.createdCount) &&
    Number(v.createdCount)+Number(v.existingCount)===total;
}
