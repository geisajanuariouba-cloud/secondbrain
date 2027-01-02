import type { MealLogEntry, Macros } from "./nutrition";
import type { HealthStorage } from "./health-water";

export type MealDay = {
  date: string;
  recorded: boolean;
  logs: Record<string, MealLogEntry>;
  completedMeals: number;
  recordedMeals: number;
  // Only values knowingly logged or chosen from the existing plan.
  macros: Macros;
  macroKnownCount: number;
};
const blank = () => ({p:0,c:0,g:0,kcal:0});
const validMacros = (m: Macros | undefined): m is Macros => !!m &&
  [m.p,m.c,m.g,m.kcal].every(v=>typeof v==="number"&&Number.isFinite(v)&&v>=0);
export function mealDayFromLogs(date: string, logs: Record<string,MealLogEntry>, plans: Record<string,Macros> = {}, recorded = true): MealDay {
  const macros = blank();
  let macroKnownCount=0,completedMeals=0;
  for(const [id,log] of Object.entries(logs)){
    if(!log || log.done!==true)continue;
    if(id!=="suplementacao") completedMeals++;
    const values=log.usedPlan===true?plans[id]:log.customMacros;
    if(validMacros(values)){
      macroKnownCount++;
      for(const key of ["p","c","g","kcal"] as const)macros[key]+=values[key];
    }
  }
  return {date,logs,recorded,completedMeals,recordedMeals:Object.values(logs).filter(e=>e?.done===true).length,macros,macroKnownCount};
}
export function readMealDay(date: string, storage: Pick<HealthStorage,"getItem"> | undefined=typeof window === "undefined" ? undefined : window.localStorage, plans:Record<string,Macros>={}):MealDay {
  try {
    const raw=storage?.getItem("alimentacao-log-"+date);
    const parsed=raw?JSON.parse(raw):{};
    if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))return mealDayFromLogs(date,parsed,plans,!!raw);
  }catch{/* corrupt saved record must not create observations */}
  return mealDayFromLogs(date,{},plans,false);
}
export function parseOptionalMacros(form:{p:string;c:string;g:string;kcal:string}):Macros|undefined{
  const val=(s:string)=>s.trim()!==""&&Number.isFinite(Number(s))&&Number(s)>=0?Number(s):undefined;
  const p=val(form.p),c=val(form.c),g=val(form.g),kcal=val(form.kcal);
  // An incomplete nutrition declaration is not zero nutrition.
  if(p===undefined||c===undefined||g===undefined)return undefined;
  return {p,c,g,kcal:kcal??Math.round(p*4+c*4+g*9)};
}
