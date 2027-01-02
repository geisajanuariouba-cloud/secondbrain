"use client";
import {useHealthData} from "@/lib/health-example";
import "./nutrition-studio.css";
import "./nutrition-optimio.css";
import { playHealthFeedback } from "@/lib/health-feedback";
import {useHealthReducedMotion} from "@/lib/use-health-motion";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Utensils, Flame, Package, ShoppingCart, Scale, Plus, X,
  Trash2, CheckCircle2, AlertTriangle, ChevronDown, ChevronUp,
  Pencil, Save, Download, Dumbbell, RotateCcw, Coffee, Sun, Moon, Apple, Zap, Soup, Pill, CalendarDays, History, Check, BookOpen, ChevronLeft, ChevronRight, Activity,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionTitle, Badge } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress";
import {
  MEAL_PLAN, INITIAL_STOCK,
  type MealLogEntry, type StockItem, type FoodShoppingItem, type Measurements, type Macros,
} from "@/lib/nutrition";
import { pct } from "@/lib/utils";
import { todayLocalISO } from "@/lib/date-utils";
import { healthDates, storedHealthDates, type HealthPeriod } from "@/lib/health-water";
import { readMealDay, mealDayFromLogs, parseOptionalMacros } from "@/lib/health-nutrition";
const PLANS = Object.fromEntries(MEAL_PLAN.map(m=>[m.id,m.macros]));
const periodOptions: {id:HealthPeriod; label:string}[]=[{id:"day",label:"Dia"},{id:"week",label:"Semana"},{id:"month",label:"Mês"},{id:"year",label:"Ano"},{id:"all",label:"Tudo"}];
const mealVisuals = {
  "suplementacao": {icon:Pill, color:"#9670c2",background:"#e7ddf6"},
  "cafe-manha": {icon:Coffee, color:"#97642b",background:"#fce6c6"},
  "lanche-manha": {icon:Apple, color:"#b43a51",background:"#f9dce4"},
  "pre-treino": {icon:Zap, color:"#96752c",background:"#f5ebbc"},
  "almoco": {icon:Soup, color:"#39775a",background:"#d8ebd6"},
  "cafe-tarde": {icon:Sun, color:"#a45a40",background:"#fae0d6"},
  "jantar": {icon:Moon, color:"#616eae",background:"#dce4fa"},
  "ceia": {icon:Apple, color:"#957259",background:"#f6e6d7"},
};
type ExtendedMealLog = MealLogEntry & { stockDebits?: Record<string,number>; legacyStockHandled?: boolean };
const mealPhotoPositions: Record<string,string> = {
  "cafe-manha":"0% 0%", "lanche-manha":"100% 0%", "almoco":"0% 50%",
  "cafe-tarde":"100% 50%", "jantar":"0% 100%", "pre-treino":"100% 100%", "ceia":"100% 0%",
};
function MealArt({id,feature=false}:{id:string;feature?:boolean}) {
  const imageId=Object.hasOwn(mealVisuals,id)?id:"almoco";
  if(mealPhotoPositions[imageId]){
    return <div aria-hidden="true" className={`ns-photo-art ${feature?"ns-photo-feature":""}`} style={{backgroundImage:`url(/health/food-r5-${imageId==="ceia"?"lanche-manha":imageId}.webp)`}}/>;
  }
  return <img src={`/health/food-${imageId}.svg`} alt="" aria-hidden="true" loading="lazy" decoding="async" width={400} height={348}/>;
}
function MealHistory({today,revision,period,setPeriod}:{today:string;revision:number;period:HealthPeriod;setPeriod:(p:HealthPeriod)=>void}) {
 const {storage:localStorage}=useHealthData();
  const [end,setEnd]=useState(today);
  const [chosen,setChosen]=useState(today);
  const reduced=useHealthReducedMotion();
  useEffect(()=>{ if(!end)setEnd(today); if(!chosen)setChosen(today) },[today,end,chosen]);
  const daily=useMemo(()=>{
    const dates=storedHealthDates(["alimentacao-log-"],localStorage);
    return healthDates(period,end||today,dates[0]).map(d=>readMealDay(d,localStorage,PLANS));
  },[period,end,today,revision]);
  const days=daily.filter(d=>d.recorded), meals=days.reduce((a,b)=>a+b.completedMeals,0);
  const chart=useMemo(()=>{
    if(daily.length<=31)return daily.map(d=>({key:d.date,date:d.date,value:d.completedMeals,recorded:d.recorded,label:new Date(d.date+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"})}));
    const groups=new Map<string,{count:number;known:number;date:string}>();
    for(const day of daily){const key=day.date.slice(0,daily.length>732?4:7), g=groups.get(key)??{count:0,known:0,date:day.date};g.count+=day.completedMeals;if(day.recorded){g.known++;g.date=day.date;}groups.set(key,g)}
    return [...groups].map(([key,g])=>({key,date:g.date,value:g.count,recorded:g.known>0,label:key.length===4?key:new Date(key+"-01T12:00:00").toLocaleDateString("pt-BR",{month:"short"})}));
  },[daily]);
  const max=Math.max(1,...chart.map(c=>c.value)), detail=readMealDay(chosen||today,localStorage,PLANS);
  return <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
    <section className="ns-history-panel">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="flex items-center gap-2 font-bold"><History size={18} style={{color:"var(--c-green)"}}/> Refeições registradas</h3><div className="flex rounded-xl bg-surface-2 p-1 text-xs">{periodOptions.map(p=><button key={p.id} aria-pressed={period===p.id} onClick={()=>setPeriod(p.id)} className={`rounded-lg px-2 py-2 sm:px-3 ${period===p.id?"bg-surface font-bold shadow-sm":"text-text-muted"}`}>{p.label}</button>)}</div></div>
      <label className="mt-3 inline-flex items-center gap-2 text-xs text-text-muted"><CalendarDays size={16}/> Até <input type="date" aria-label="Data final do histórico" max={today} value={end} onChange={e=>{if(e.target.value){setEnd(e.target.value);setChosen(e.target.value)}}} className="rounded-xl bg-surface-2 px-2 py-2 text-text"/></label>
      <div className="ns-history-metrics">{[{label:"Refeições",value:meals},{label:"Dias registrados",value:days.length},{label:"Média / dia",value:days.length?(meals/days.length).toFixed(1).replace(".",","):"—"}].map(k=><div key={k.label}><small>{k.label}</small><strong>{k.value}</strong></div>)}</div>
      <div className="relative mt-6 h-[205px] overflow-x-auto"><div className="ns-chart flex h-full min-w-full items-end gap-1 pb-7" style={{minWidth:chart.length>16?chart.length*22:undefined}}>
        {chart.map((d,i)=><button title={d.label+" · "+(d.recorded?d.value+" refeições":"sem registro")} aria-label={d.label+" · "+(d.recorded?d.value+" refeições":"sem registro")} onClick={()=>setChosen(d.date)} className="ns-chart-column group flex h-full flex-1 items-end" key={d.key}><motion.div initial={{height:0}} animate={{height:d.recorded?Math.max(2,d.value/max*100)+"%":"2px"}} transition={{duration:reduced?0:.48,delay:reduced?0:Math.min(i*.015,.15)}} className={`ns-chart-bar ${d.recorded?"":"missing"}`} style={{marginBottom:0}}/><span className="ns-chart-tooltip">{d.recorded?d.value+" registros":"Sem registro"}</span>{(chart.length<=16||i%5===0)&&<span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[9px] whitespace-nowrap text-text-muted">{d.label}</span>}</button>)}
      </div></div>
      {days.length===0&&<p className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-text-muted">Sem registros nesse período.</p>}
      <p className="mt-2 text-xs text-text-muted">Selecione uma barra para abrir o diário. Períodos longos agrupam refeições por mês ou ano.</p>
    </section>
    <section className="ns-history-panel">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Diário</h3><input type="date" aria-label="Data do diário de alimentação" value={chosen} max={today} onChange={e=>e.target.value&&setChosen(e.target.value)} className="rounded-xl bg-surface-2 px-3 py-2 text-xs"/></div>
      <div className="mt-4 space-y-2">
        {Object.entries(detail.logs).filter(([,log])=>log?.done).map(([id,log])=>{const meal=MEAL_PLAN.find(m=>m.id===id),icon=mealVisuals[id as keyof typeof mealVisuals]?.icon??Utensils,Icon=icon;return <motion.div layout={!reduced} key={id} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-surface" style={{color:"var(--c-green)"}}><Icon size={18}/></span><div className="min-w-0 flex-1"><p className="font-semibold text-sm">{meal?.name??"Refeição livre"}</p><p className="truncate text-xs text-text-muted">{log.usedPlan?"Registro do plano":log.customDescription??"Registro personalizado"}</p></div><span className="text-xs text-text-muted">{log.doneAt?new Date(log.doneAt).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"—"}</span></motion.div>})}
        {!detail.recordedMeals&&<p className="py-8 text-center text-sm text-text-muted">Nenhuma refeição registrada.</p>}
      </div>
      {detail.macroKnownCount>0&&<div className="mt-5 rounded-2xl bg-surface-2 p-4"><h4 className="text-xs font-semibold text-text-muted">Valores das refeições com informações nutricionais</h4><div className="mt-3 flex flex-wrap gap-2">{[{name:"Proteína",amount:detail.macros.p,color:"#7bb1cf"},{name:"Carboidratos",amount:detail.macros.c,color:"#d6b178"},{name:"Gordura",amount:detail.macros.g,color:"#aaa3d9"}].map(v=><div key={v.name} className="flex-1 min-w-[76px] rounded-xl bg-surface p-2"><div className="h-1.5 rounded-full" style={{background:v.color}}/><p className="mt-2 text-xs text-text-muted">{v.name}</p><p className="font-semibold">{v.amount} g</p></div>)}</div><p className="mt-3 text-xs text-text-muted">{detail.macros.kcal} kcal declaradas no diário · não inclui entradas sem dados.</p></div>}
    </section>
  </div>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getTodayDate() {
  return todayLocalISO();
}

function formatDate(d: string) {
  return new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function isSunday() {
  return new Date().getDay() === 0;
}

// ─── Types ───────────────────────────────────────────────────────────────────

type Tab = "hoje" | "historico" | "estoque" | "compras" | "medidas";

type DifferentForm = {
  description: string;
  kcal: string;
  p: string;
  c: string;
  g: string;
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AlimentacaoPage() {
 const {storage:localStorage,example}=useHealthData();
  const today = getTodayDate();

  const [tab, setTab] = useState<Tab>("hoje");

  // ── Hoje ──────────────────────────────────────────────────────────────────
  const [mealLogs, setMealLogs] = useState<Record<string, ExtendedMealLog>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [differentMode, setDifferentMode] = useState<string | null>(null);
  const [differentForms, setDifferentForms] = useState<Record<string, DifferentForm>>({});
  const [isTrainingDay, setIsTrainingDay] = useState(false);
  const [historyRevision,setHistoryRevision]=useState(0);
  const [period,setPeriod]=useState<HealthPeriod>("week");
  const [loadedDay,setLoadedDay]=useState("");
  const [showNutrition,setShowNutrition]=useState(false);
  const [freeMeal,setFreeMeal]=useState("");
  const reduced=useHealthReducedMotion();

  // ── Estoque ───────────────────────────────────────────────────────────────
  const [stock, setStock] = useState<StockItem[]>([]);
  const [editingStock, setEditingStock] = useState<string | null>(null);
  const [editStockVal, setEditStockVal] = useState("");
  const [addingStock, setAddingStock] = useState(false);
  const [newStock, setNewStock] = useState({ name: "", unit: "un", current: "", weeklyNeeded: "", alertAt: "", emoji: "📦" });

  // ── Compras ───────────────────────────────────────────────────────────────
  const [shopping, setShopping] = useState<FoodShoppingItem[]>([]);
  const [addingShopping, setAddingShopping] = useState(false);
  const [newShopping, setNewShopping] = useState({ name: "", qty: "", unit: "un", stockId: "" });
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [completingQty, setCompletingQty] = useState("");

  // ── Medidas ───────────────────────────────────────────────────────────────
  const [measurements, setMeasurements] = useState<Measurements[]>([]);
  const [newM, setNewM] = useState({ weight: "", waist: "", hip: "", arm: "", thigh: "" });

  // ─── Persist helpers ────────────────────────────────────────────────────────

  const saveStock = useCallback((s: StockItem[]) => {
    localStorage.setItem("alimentacao-stock", JSON.stringify(s));
  }, []);

  const saveShopping = useCallback((s: FoodShoppingItem[]) => {
    localStorage.setItem("alimentacao-shopping", JSON.stringify(s));
  }, []);

  // ─── Load state ────────────────────────────────────────────────────────────

  useEffect(() => {
    const rawLog = localStorage.getItem(`alimentacao-log-${today}`);
    setMealLogs(rawLog ? JSON.parse(rawLog) : {});
    setLoadedDay(today);

    const rawStock = localStorage.getItem("alimentacao-stock");
    setStock(rawStock ? JSON.parse(rawStock) : structuredClone(INITIAL_STOCK));

    const rawShopping = localStorage.getItem("alimentacao-shopping");
    setShopping(rawShopping ? JSON.parse(rawShopping) : []);

    const rawMed = localStorage.getItem("alimentacao-medidas");
    setMeasurements(rawMed ? JSON.parse(rawMed) : []);

    const rawTraining = localStorage.getItem(`alimentacao-training-${today}`);
    setIsTrainingDay(rawTraining === "true");
  }, [today]);

  // ─── Persist meal log ──────────────────────────────────────────────────────

  useEffect(() => {
    if (loadedDay !== today) return;
    const key=`alimentacao-log-${today}`,raw=JSON.stringify(mealLogs);
    if(localStorage.getItem(key)!==raw&&(Object.keys(mealLogs).length>0||localStorage.getItem(key)!==null)){
      localStorage.setItem(key,raw);
      if(!example)window.dispatchEvent(new CustomEvent("health-data-change",{detail:{area:"nutrition",date:today}}));
      setHistoryRevision(r=>r+1);
    }
  }, [mealLogs, today,loadedDay]);

  // ─── Macros ────────────────────────────────────────────────────────────────

  const todayStats = mealDayFromLogs(today,mealLogs,PLANS);
  const consumedMacros = todayStats.macros;

  const commitStock=(next:StockItem[])=>{setStock(next);saveStock(next)};
  const maybeAddShopping=(next:StockItem[])=>{
    const missing=next.filter(item=>item.current<=0&&!shopping.some(sh=>sh.stockId===item.id&&!sh.done));
    if(!missing.length)return;
    const nextShopping=[...shopping,...missing.map(item=>({id:`auto-${item.id}-${Date.now()}`,name:item.name,qty:item.weeklyNeeded,unit:item.unit,stockId:item.id,done:false,addedAt:today,auto:true}))];
    setShopping(nextShopping); saveShopping(nextShopping);
  };
  const restoreStock=(log:ExtendedMealLog|undefined)=>{
    if(!log?.stockDebits)return;
    const next=stock.map(item=>({...item,current:item.current+(log.stockDebits?.[item.id]??0)}));
    commitStock(next);
  };
  const resetMeal=(mealId:string)=>{
    const log=mealLogs[mealId];
    if(!log?.done)return;
    playHealthFeedback("tap");
    restoreStock(log);
    // Preserve unknown historical debit instead of guessing and potentially duplicating stock.
    const next={...mealLogs};
    if(log.usedPlan&&!log.stockDebits||log.legacyStockHandled)next[mealId]={done:false,usedPlan:true,legacyStockHandled:true};
    else delete next[mealId];
    setMealLogs(next);
  };
  const markDone=(mealId:string)=>{
    const log=mealLogs[mealId];
    if(log?.done){resetMeal(mealId);return}
    const meal=MEAL_PLAN.find(m=>m.id===mealId);
    if(!meal)return;
    const stockDebits:Record<string,number>={};
    if(!log?.legacyStockHandled){
      const next=stock.map(item=>{const debit=meal.items.filter(i=>i.stockId===item.id).reduce((acc,i)=>acc+(i.deduct??0),0);const taken=Math.min(item.current,debit);if(taken>0)stockDebits[item.id]=taken;return {...item,current:Math.max(0,item.current-taken)}});
      commitStock(next);maybeAddShopping(next);
    }
    setMealLogs(prev=>({...prev,[mealId]:{done:true,usedPlan:true,doneAt:new Date().toISOString(),stockDebits,legacyStockHandled:log?.legacyStockHandled}}));
    setDifferentMode(null);
    playHealthFeedback("success");
  };
  const saveDifferent=(mealId:string)=>{
    const form=differentForms[mealId];
    if(!form?.description.trim())return;
    const previous=mealLogs[mealId];
    restoreStock(previous);
    const customMacros=parseOptionalMacros(form);
    setMealLogs(prev=>({...prev,[mealId]:{done:true,usedPlan:false,doneAt:new Date().toISOString(),customDescription:form.description.trim(),customMacros,legacyStockHandled:previous?.legacyStockHandled||!!(previous?.usedPlan&&previous.done&&!previous.stockDebits)}}));
    setDifferentMode(null);
    playHealthFeedback("success");
  };
  const addFreeMeal=()=>{
    if(!freeMeal.trim())return;
    const id="livre-"+(typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():Date.now());
    setMealLogs(prev=>({...prev,[id]:{done:true,usedPlan:false,doneAt:new Date().toISOString(),customDescription:freeMeal.trim()}}));
    setFreeMeal("");
    playHealthFeedback("success");
  };

  // ─── Stock actions ────────────────────────────────────────────────────────

  const saveStockEdit = (id: string) => {
    const val = parseFloat(editStockVal);
    if (isNaN(val) || val < 0) return;
    setStock((prev) => {
      const updated = prev.map((s) => s.id === id ? { ...s, current: val } : s);
      saveStock(updated);
      return updated;
    });
    setEditingStock(null);
  };

  const deleteStock = (id: string) => {
    setStock((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      saveStock(updated);
      return updated;
    });
  };

  const addStockItem = () => {
    if (!newStock.name.trim()) return;
    const item: StockItem = {
      id: `custom-${Date.now()}`,
      name: newStock.name.trim(),
      unit: newStock.unit,
      current: parseFloat(newStock.current) || 0,
      weeklyNeeded: parseFloat(newStock.weeklyNeeded) || 0,
      alertAt: parseFloat(newStock.alertAt) || 0,
      emoji: newStock.emoji,
    };
    setStock((prev) => {
      const updated = [...prev, item];
      saveStock(updated);
      return updated;
    });
    setNewStock({ name: "", unit: "un", current: "", weeklyNeeded: "", alertAt: "", emoji: "📦" });
    setAddingStock(false);
  };

  const addToShoppingList = (s: StockItem) => {
    const already = shopping.find((i) => i.stockId === s.id && !i.done);
    if (already) return;
    setShopping((prev) => {
      const updated = [...prev, {
        id: `sh-${s.id}-${Date.now()}`,
        name: s.name,
        qty: s.weeklyNeeded,
        unit: s.unit,
        stockId: s.id,
        done: false,
        addedAt: today,
      }];
      saveShopping(updated);
      return updated;
    });
  };

  // ─── Shopping actions ─────────────────────────────────────────────────────

  const addShoppingItem = () => {
    if (!newShopping.name.trim()) return;
    setShopping((prev) => {
      const updated = [...prev, {
        id: `sh-${Date.now()}`,
        name: newShopping.name.trim(),
        qty: parseFloat(newShopping.qty) || 1,
        unit: newShopping.unit,
        stockId: newShopping.stockId || undefined,
        done: false,
        addedAt: today,
      }];
      saveShopping(updated);
      return updated;
    });
    setNewShopping({ name: "", qty: "", unit: "un", stockId: "" });
    setAddingShopping(false);
  };

  const completeShoppingItem = (id: string) => {
    const qty = parseFloat(completingQty);
    setShopping((prev) => {
      const updated = prev.map((i) => {
        if (i.id !== id) return i;
        // Add to stock if linked
        if (i.stockId && !isNaN(qty) && qty > 0) {
          setStock((prevStock) => {
            const s = prevStock.map((st) =>
              st.id === i.stockId ? { ...st, current: st.current + qty } : st
            );
            saveStock(s);
            return s;
          });
        }
        return { ...i, done: true, completedAt: today };
      });
      saveShopping(updated);
      return updated;
    });
    setCompletingId(null);
    setCompletingQty("");
  };

  const deleteShoppingItem = (id: string) => {
    setShopping((prev) => {
      const updated = prev.filter((i) => i.id !== id);
      saveShopping(updated);
      return updated;
    });
  };

  const clearDoneShopping = () => {
    setShopping((prev) => {
      const updated = prev.filter((i) => !i.done);
      saveShopping(updated);
      return updated;
    });
  };

  // ─── Measurements actions ─────────────────────────────────────────────────

  const saveMeasurement = () => {
    const m: Measurements = {
      date: today,
      weight: newM.weight ? parseFloat(newM.weight) : undefined,
      waist: newM.waist ? parseFloat(newM.waist) : undefined,
      hip: newM.hip ? parseFloat(newM.hip) : undefined,
      arm: newM.arm ? parseFloat(newM.arm) : undefined,
      thigh: newM.thigh ? parseFloat(newM.thigh) : undefined,
    };
    setMeasurements((prev) => {
      const filtered = prev.filter((x) => x.date !== today);
      const updated = [m, ...filtered];
      localStorage.setItem("alimentacao-medidas", JSON.stringify(updated));
      return updated;
    });
    setNewM({ weight: "", waist: "", hip: "", arm: "", thigh: "" });
  };

  const exportNutritionData = () => {
    const allLogs: Record<string, unknown> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("alimentacao-log-")) {
        allLogs[key.replace("alimentacao-log-", "")] = JSON.parse(localStorage.getItem(key)!);
      }
    }
    const data = {
      exportedAt: new Date().toISOString(),
      medidas: measurements,
      refeicoes: allLogs,
      plano: MEAL_PLAN.map((m) => ({ id: m.id, name: m.name, macros: m.macros })),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nutrição-livia-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ─── Computed ──────────────────────────────────────────────────────────────

  const alertCount = stock.filter((s) => s.current <= s.alertAt).length;
  const pendingShopping = shopping.filter((i) => !i.done).length;
  const todayMeasurement = measurements.find((m) => m.date === today);
  const meals = isTrainingDay ? MEAL_PLAN : MEAL_PLAN.filter((m) => !m.onlyTraining);

  const featuredMeal=meals.find(m=>m.id===expanded)??meals.find(m=>m.id==="almoco")??meals[0];
  const mealsOnly=meals.filter(m=>m.id!=="suplementacao");
  const loggedPlanned=mealsOnly.filter(m=>mealLogs[m.id]?.done).length;
  const weekly=loadedDay===today?healthDates("week",today).map(date=>date===today&&Object.keys(mealLogs).length?todayStats:readMealDay(date,localStorage,PLANS)):[];
  const weeklyCount=weekly.reduce((sum,d)=>sum+d.completedMeals,0);
  const weekMax=Math.max(6,...weekly.map(d=>d.completedMeals));
  const chooseMeal=(id:string)=>{playHealthFeedback(expanded===id?"close":"select");setExpanded(expanded===id?null:id);setDifferentMode(null)};
  const moveMeal=(dir:number)=>{if(!meals.length)return;const index=meals.findIndex(m=>m.id===featuredMeal?.id);const selected=meals[(index+dir+meals.length)%meals.length];playHealthFeedback("select");setExpanded(selected.id);setDifferentMode(null);document.getElementById("meal-"+selected.id)?.scrollIntoView({behavior:reduced?"instant":"smooth",block:"nearest",inline:"nearest"})};
  const openDifferent=(id:string)=>{playHealthFeedback("open");setExpanded(id);setDifferentMode(id)};

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="nutrition-studio space-y-6">
      <PageHeader
        headingLevel={2}
        title="Alimentação"
        subtitle="Plano, diário e estoque integrados"
        icon={<Utensils size={24} />}
        accent="var(--c-blue)"
        action={
          <Badge color="var(--c-blue)">{todayStats.completedMeals} refeições registradas</Badge>
        }
      />

      {/* Tabs */}
      <div className="ns-tabs" role="tablist" aria-label="Alimentação">
        {(["hoje", "historico", "estoque", "compras", "medidas"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => {playHealthFeedback("select");setTab(t)}}
            className="ns-tab"
            role="tab"
            aria-selected={tab===t}
          >
            {t === "hoje" && <Utensils size={14} />}
            {t === "historico" && <History size={14} />}
            {t === "estoque" && <Package size={14} />}
            {t === "compras" && <ShoppingCart size={14} />}
            {t === "medidas" && <Scale size={14} />}
            {t === "historico" ? "Histórico" : t.charAt(0).toUpperCase() + t.slice(1)}
            {t === "estoque" && alertCount > 0 && (
              <span className="ml-1 rounded-full bg-warning px-1.5 py-0.5 text-[10px] font-bold text-white">{alertCount}</span>
            )}
            {t === "compras" && pendingShopping > 0 && (
              <span className="ml-1 rounded-full bg-c-pink px-1.5 py-0.5 text-[10px] font-bold text-white">{pendingShopping}</span>
            )}
          </button>
        ))}
      </div>

      {/* ─── HOJE ───────────────────────────────────────────────────────────── */}
      {tab === "hoje" && (
        <>
          <section className="n6-bento" aria-label="Resumo alimentar">
            <div className="n6-panel n6-photo-stage">
              <AnimatePresence mode="wait" initial={false}><motion.div key={featuredMeal?.id} initial={{opacity:0,rotateY:-13,scale:1.05,x:-14}} animate={{opacity:1,rotateY:0,scale:1,x:0}} exit={{opacity:0,rotateY:12,scale:.97,x:9}} transition={{duration:reduced?0:.32,ease:[.2,.75,.3,1]}} className="n6-photo-layer"><MealArt id={featuredMeal?.id??"almoco"} feature/></motion.div></AnimatePresence>
              <div className="n6-photo-controls"><motion.button whileTap={reduced?undefined:{scale:.88}} aria-label="Refeição anterior" onClick={()=>moveMeal(-1)}><ChevronLeft size={19}/></motion.button><motion.button whileTap={reduced?undefined:{scale:.88}} aria-label="Próxima refeição" onClick={()=>moveMeal(1)}><ChevronRight size={19}/></motion.button></div>
              <div className="n6-photo-caption"><small>NO SEU PLANO · IMAGEM ILUSTRATIVA</small><strong>{featuredMeal?.name}</strong><p>{featuredMeal?.items.slice(0,3).map(i=>i.name).join(" · ")}</p></div>
            </div>
            <div className="n6-panel n6-summary">
              <div className="n6-caption"><span>Hoje</span><Utensils size={17}/></div>
              <div className="n6-summary-read"><motion.b key={todayStats.completedMeals} initial={{opacity:0,y:6,scale:.92}} animate={{opacity:1,y:0,scale:1}} transition={{duration:reduced?0:.28}}>{todayStats.completedMeals}</motion.b><small>Refeições<br/>registradas</small></div>
              <div className="n6-segments" aria-label={`${loggedPlanned} refeições do plano registradas`}>{mealsOnly.map(m=><motion.span key={m.id} className={mealLogs[m.id]?.done?"done":""} initial={false} animate={{scaleY:mealLogs[m.id]?.done?1:.82}} transition={{duration:reduced?0:.35,type:"spring"}} />)}</div>
              <p>{loggedPlanned} do plano registradas</p>
            </div>
            <div className="n6-panel n6-chart-tile">
              <div className="n6-caption"><span>Últimos 7 dias</span><button aria-label="Abrir histórico alimentar" onClick={()=>{playHealthFeedback("open");setTab("historico")}}><Activity size={14}/></button></div>
              <div className="n6-week-chart" aria-label="Refeições registradas nos últimos sete dias">
                {weekly.map((d,i)=><div className="n6-week-col" key={d.date} title={d.recorded?`${d.completedMeals} refeições`:"Sem registro"}><div className="n6-week-stack">{Array.from({length:6},(_,j)=><motion.i key={j} initial={{opacity:.25,scaleY:.35}} animate={{opacity:1,scaleY:1}} transition={{duration:reduced?0:.35,delay:reduced?0:(i+j)*.015}} className={!d.recorded?"unknown":j<(d.completedMeals===0?0:Math.max(1,Math.round(d.completedMeals/weekMax*6)))?"on":""}/>)}</div><small>{new Date(d.date+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"narrow"})}</small></div>)}
              </div>
              <p className="n6-chart-foot"><span>{weekMax>6?`Total · escala ${weekMax}/dia`:"Total"}</span><b>{weeklyCount}</b></p>
            </div>
            <div className="n6-panel n6-controls">
              <motion.button whileTap={reduced?undefined:{scale:.96}} className="n6-control" onClick={()=>{playHealthFeedback("tap");setIsTrainingDay(!isTrainingDay);localStorage.setItem(`alimentacao-training-${today}`,String(!isTrainingDay))}} aria-pressed={isTrainingDay}><span><Dumbbell size={17}/></span>{isTrainingDay?"Dia de treino ativo":"Dia de treino"}</motion.button>
              <motion.button whileTap={reduced?undefined:{scale:.96}} onClick={()=>{playHealthFeedback(showNutrition?"close":"open");setShowNutrition(v=>!v)}} aria-expanded={showNutrition} className="n6-control"><span><BookOpen size={17}/></span>Nutrição</motion.button>
              <motion.button whileTap={reduced?undefined:{scale:.96}} onClick={()=>{playHealthFeedback("open");setTab("historico")}} className="n6-control primary"><span><History size={17}/></span>Histórico</motion.button>
            </div>
          </section>
          <AnimatePresence>{showNutrition&&<motion.div initial={{height:0,opacity:0}} animate={{height:"auto",opacity:1}} exit={{height:0,opacity:0}} className="overflow-hidden">
            <div className="n6-macro-bento">{[{label:"Energia declarada",value:consumedMacros.kcal,unit:"kcal"},{label:"Proteína",value:consumedMacros.p,unit:"g"},{label:"Carboidrato",value:consumedMacros.c,unit:"g"},{label:"Gordura",value:consumedMacros.g,unit:"g"}].map((v,i)=><div key={v.label} className="n6-macro-tile"><i style={{background:["#5db5f1","#8c82e6","#e6ab51","#64bba0"][i]}}/><span>{v.label}</span><strong>{todayStats.macroKnownCount?v.value:"—"} {v.unit}</strong></div>)}</div>
            <p className="mt-2 text-xs text-text-muted">Valores do plano ou informados por você; sem estimar entradas incompletas.</p>
          </motion.div>}</AnimatePresence>
          <div className="n6-meals-header"><h3>Seu plano do dia</h3><small>Deslize ou selecione</small></div>
          <div className="n6-filmstrip" aria-label="Refeições do dia">
            {meals.map((meal,i)=>{
              const log=mealLogs[meal.id], isDone=!!log?.done, active=expanded===meal.id;
              return <motion.article id={"meal-"+meal.id} initial={{opacity:0,y:8,scale:.96}} animate={{opacity:1,y:0,scale:1}} transition={{duration:reduced?0:.25,delay:reduced?0:i*.025}} key={meal.id} className={`n6-film-card ${active?"active":""}`}>
                <button className="n6-film-cover" onClick={()=>chooseMeal(meal.id)} aria-expanded={active} aria-label={meal.name+" — detalhes"}><MealArt id={meal.id}/></button>
                <motion.button whileTap={reduced?undefined:{scale:.85}} initial={false} animate={{scale:isDone?1.04:1}} onClick={()=>markDone(meal.id)} aria-label={isDone?"Desfazer "+meal.name:"Registrar "+meal.name} aria-pressed={isDone} className="n6-film-mark"><Check size={18} strokeWidth={isDone?2.8:1.5}/></motion.button>
                <div className="n6-film-caption"><button onClick={()=>chooseMeal(meal.id)}>{meal.name}</button><span>{isDone?log.doneAt?new Date(log.doneAt).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"Registrado":meal.optional?"Opcional":meal.onlyTraining?"Treino":"Plano salvo"}</span></div>
                <div className="n6-film-ingredients"><button onClick={()=>chooseMeal(meal.id)}>{active?"Fechar":"Ingredientes"}{active?<ChevronUp size={13}/>:<ChevronDown size={13}/>}</button><button onClick={()=>openDifferent(meal.id)}>Comi diferente</button></div>
              </motion.article>
            })}
          </div>
          <AnimatePresence>{expanded&&featuredMeal&&meals.some(m=>m.id===expanded)&&(()=>{
            const meal=featuredMeal, isDifferent=differentMode===meal.id, form=differentForms[meal.id]??{description:"",kcal:"",p:"",c:"",g:""};
            return <motion.section key={meal.id} id="ns-meal-details" className="n6-detail-dock" initial={{height:0,opacity:0,y:-8}} animate={{height:"auto",opacity:1,y:0}} exit={{height:0,opacity:0}}>
              <div className="n6-dock-title"><div><span className="ns-kicker">ITENS DO PLANO</span><h3>{meal.name}</h3></div><button onClick={()=>{playHealthFeedback("close");setExpanded(null);setDifferentMode(null)}} aria-label="Fechar detalhes da refeição"><X size={19}/></button></div>
              <div className="n6-ingredient-chips">{meal.items.map(item=><div key={item.name}><span>{item.name}</span><b>{item.qty}</b></div>)}</div>
              {!isDifferent&&<button className="ns-action" onClick={()=>{playHealthFeedback("open");setDifferentMode(meal.id)}}>Comi diferente</button>}
              {isDifferent&&<div className="mt-3 space-y-2 rounded-xl border border-border p-3">
                <p className="text-xs font-semibold">O que você comeu?</p>
                <textarea aria-label="Descrição da refeição" autoFocus rows={2} placeholder="Descreva sua refeição" value={form.description} onChange={e=>setDifferentForms(p=>({...p,[meal.id]:{...form,description:e.target.value}}))} className="w-full resize-none rounded-lg bg-surface-2 p-3 text-sm outline-none"/>
                <details className="text-xs"><summary className="cursor-pointer text-text-muted">Informações nutricionais (opcional)</summary><div className="grid grid-cols-2 gap-2 mt-2">{[{key:"kcal",label:"kcal"},{key:"p",label:"Proteína (g)"},{key:"c",label:"Carboidratos (g)"},{key:"g",label:"Gordura (g)"}].map(({key,label})=><label key={key} className="text-text-muted">{label}<input min={0} type="number" step="any" value={(form as Record<string,string>)[key]} onChange={e=>setDifferentForms(p=>({...p,[meal.id]:{...form,[key]:e.target.value}}))} className="mt-1 w-full rounded-lg bg-surface-2 p-2 text-text"/></label>)}</div><p className="mt-1">Sem dados completos, o registro fica apenas descritivo.</p></details>
                <div className="flex gap-2"><button onClick={()=>saveDifferent(meal.id)} disabled={!form.description.trim()} className="ns-action ns-action-primary flex-1 disabled:opacity-40">Salvar registro</button><button aria-label="Cancelar refeição personalizada" onClick={()=>setDifferentMode(null)} className="grid w-10 place-items-center rounded-xl bg-surface-2"><X size={16}/></button></div>
              </div>}
            </motion.section>
          })()}</AnimatePresence>
          <section className="n6-free">
            <h3>Refeições livres</h3>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();addFreeMeal()}}><input aria-label="Outra refeição" placeholder="Ex.: café com leite" value={freeMeal} onChange={e=>setFreeMeal(e.target.value)} className="min-w-[140px] flex-1 rounded-xl bg-surface-2 p-3 text-sm outline-none"/><button disabled={!freeMeal.trim()} className="ns-action ns-action-primary disabled:opacity-40"><Plus size={15}/> Registrar</button></form>
            <div className="n6-logs grid gap-2 md:grid-cols-2">{Object.entries(mealLogs).filter(([id,l])=>!MEAL_PLAN.some(m=>m.id===id)&&l.done).map(([id,log])=><div key={id} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3"><Coffee size={17}/><p className="flex-1 text-sm break-words">{log.customDescription??"Refeição"}</p><button aria-label="Desfazer refeição livre" className="grid h-9 w-9 place-items-center rounded-lg" onClick={()=>resetMeal(id)}><X size={15}/></button></div>)}</div>
          </section>
        </>
      )}
      {tab==="historico"&&<MealHistory today={today} revision={historyRevision} period={period} setPeriod={setPeriod}/>}

      {/* ─── ESTOQUE ────────────────────────────────────────────────────────── */}
      {tab === "estoque" && (
        <>
          {alertCount > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
              <AlertTriangle size={16} />
              {alertCount} {alertCount === 1 ? "item está" : "itens estão"} com estoque baixo
            </div>
          )}

          <div className="ns-pantry">
            {stock.map((s) => {
              const isLow = s.current <= s.alertAt;
              const isEditing = editingStock === s.id;
              const pctFull = s.weeklyNeeded > 0 ? pct(s.current, s.weeklyNeeded) : 100;
              const alreadyInList = shopping.some((i) => i.stockId === s.id && !i.done);

              return (
                <Card key={s.id} className={`ns-stock-row ${isLow?"low":""}`}>
                  <div className="flex items-start gap-2">
                    <span className="ns-stock-food">{s.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1">
                        <p className="truncate text-sm font-semibold">{s.name}</p>
                        {isLow && <AlertTriangle size={13} className="shrink-0 text-warning" />}
                      </div>

                      {/* Current quantity */}
                      {isEditing ? (
                        <div className="mt-1 flex items-center gap-1">
                          <input
                            autoFocus
                            type="number"
                            value={editStockVal}
                            onChange={(e) => setEditStockVal(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && saveStockEdit(s.id)}
                            className="w-20 rounded-lg border border-c-green/50 bg-surface px-2 py-1 text-sm outline-none"
                          />
                          <span className="text-xs text-text-muted">{s.unit}</span>
                          <button onClick={() => saveStockEdit(s.id)} className="text-c-green">
                            <Save size={14} />
                          </button>
                          <button onClick={() => setEditingStock(null)} className="text-text-muted">
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setEditingStock(s.id); setEditStockVal(String(s.current)); }}
                          className="group mt-1 flex items-center gap-1 text-sm"
                        >
                          <span className={`font-bold ${isLow ? "text-warning" : "text-text"}`}>
                            {s.current}
                          </span>
                          <span className="text-xs text-text-muted">/ {s.weeklyNeeded} {s.unit}</span>
                          <Pencil size={11} className="text-text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                      )}

                      <div className="mt-1.5">
                        <ProgressBar value={pctFull} color={isLow ? "var(--warning)" : "var(--c-blue)"} />
                      </div>

                      {s.alertAt > 0 && (
                        <p className="mt-1 text-[10px] text-text-muted">Alerta em: {s.alertAt} {s.unit}</p>
                      )}
                    </div>

                    <div className="flex flex-col gap-1">
                      <button
                        onClick={() => addToShoppingList(s)}
                        disabled={alreadyInList}
                        title={alreadyInList ? "Já na lista" : "Adicionar à lista de compras"}
                        className="grid h-7 w-7 place-items-center rounded-lg border border-border text-text-muted hover:text-c-green hover:border-c-green/40 disabled:opacity-30 transition-all"
                      >
                        <ShoppingCart size={13} />
                      </button>
                      <button
                        onClick={() => deleteStock(s.id)}
                        className="grid h-7 w-7 place-items-center rounded-lg border border-border text-text-muted hover:text-error hover:border-error/40 transition-all"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Add stock item */}
          <Card>
            <SectionTitle>Adicionar alimento ao estoque</SectionTitle>
            <AnimatePresence>
              {addingStock ? (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 space-y-2"
                >
                  <div className="flex gap-2">
                    <input
                      autoFocus
                      placeholder="Nome do alimento"
                      value={newStock.name}
                      onChange={(e) => setNewStock((p) => ({ ...p, name: e.target.value }))}
                      className="flex-1 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-c-green/60"
                    />
                    <input
                      placeholder="emoji"
                      value={newStock.emoji}
                      onChange={(e) => setNewStock((p) => ({ ...p, emoji: e.target.value }))}
                      className="w-16 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none text-center"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input placeholder="Unidade (g, un, cx...)" value={newStock.unit}
                      onChange={(e) => setNewStock((p) => ({ ...p, unit: e.target.value }))}
                      className="flex-1 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none" />
                    <input type="number" placeholder="Atual" value={newStock.current}
                      onChange={(e) => setNewStock((p) => ({ ...p, current: e.target.value }))}
                      className="w-24 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none" />
                    <input type="number" placeholder="Semanal" value={newStock.weeklyNeeded}
                      onChange={(e) => setNewStock((p) => ({ ...p, weeklyNeeded: e.target.value }))}
                      className="w-24 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none" />
                    <input type="number" placeholder="Alerta" value={newStock.alertAt}
                      onChange={(e) => setNewStock((p) => ({ ...p, alertAt: e.target.value }))}
                      className="w-24 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none" />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={addStockItem}
                      className="flex-1 rounded-xl py-2 text-sm font-semibold text-white"
                      style={{ background: "var(--c-green)" }}>
                      Adicionar
                    </button>
                    <button onClick={() => setAddingStock(false)}
                      className="grid h-9 w-9 place-items-center rounded-xl border border-border text-text-muted">
                      <X size={15} />
                    </button>
                  </div>
                </motion.div>
              ) : (
                <button onClick={() => setAddingStock(true)}
                  className="mt-3 flex w-full items-center gap-2 rounded-xl border border-dashed border-border px-4 py-3 text-sm text-text-muted hover:border-c-green/50 hover:text-c-green transition-colors">
                  <Plus size={15} /> Novo alimento
                </button>
              )}
            </AnimatePresence>
          </Card>
        </>
      )}

      {/* ─── COMPRAS ────────────────────────────────────────────────────────── */}
      {tab === "compras" && (
        <>
          <p className="text-xs text-text-muted px-1">
            Quando você marcar um item como comprado, a quantidade é automaticamente adicionada ao estoque.
          </p>

          {/* Pending items */}
          <Card>
            <div className="flex items-center justify-between">
              <SectionTitle>
                <span className="flex items-center gap-2">
                  <ShoppingCart size={15} style={{ color: "var(--c-green)" }} />
                  Para comprar ({pendingShopping})
                </span>
              </SectionTitle>
              {shopping.some((i) => i.done) && (
                <button onClick={clearDoneShopping}
                  className="text-xs text-text-muted hover:text-error underline">
                  Limpar concluídos
                </button>
              )}
            </div>

            <div className="mt-3 space-y-2">
              {shopping.length === 0 && (
                <p className="py-4 text-center text-sm text-text-muted">Lista vazia 🎉</p>
              )}
              {shopping.map((item) => (
                <div key={item.id}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all ${
                    item.done ? "border-border/50 opacity-50" : item.auto ? "border-warning/30 bg-warning/5" : "border-border"
                  }`}
                >
                  <button
                    onClick={() => {
                      if (item.done) return;
                      setCompletingId(item.id);
                      setCompletingQty(String(item.qty));
                    }}
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 text-[10px] transition-all ${
                      item.done ? "border-c-green bg-c-green text-white" : "border-border-strong text-transparent hover:border-c-green/60"
                    }`}
                  >
                    ✓
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className={`text-sm font-medium ${item.done ? "line-through" : ""}`}>{item.name}</p>
                      {item.auto && !item.done && (
                        <Badge color="var(--warning)">estoque zerou</Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-text-muted">
                      {item.qty} {item.unit}
                      {item.stockId && ` · vinculado ao estoque`}
                    </p>
                  </div>

                  <button onClick={() => deleteShoppingItem(item.id)}
                    className="text-text-muted hover:text-error">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            {/* Complete modal */}
            <AnimatePresence>
              {completingId && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
                  onClick={() => setCompletingId(null)}
                >
                  <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.9, opacity: 0 }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-80 rounded-2xl border border-border bg-surface p-5 shadow-xl"
                  >
                    <p className="font-semibold">Quanto você comprou?</p>
                    <p className="mt-1 text-xs text-text-muted">
                      {shopping.find((i) => i.id === completingId)?.name} ·{" "}
                      {shopping.find((i) => i.id === completingId)?.unit}
                    </p>
                    <input
                      autoFocus
                      type="number"
                      value={completingQty}
                      onChange={(e) => setCompletingQty(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && completeShoppingItem(completingId)}
                      className="mt-3 w-full rounded-xl border border-border bg-surface-2 px-4 py-2.5 text-sm outline-none focus:border-c-green/60"
                    />
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => completeShoppingItem(completingId)}
                        className="flex-1 rounded-xl py-2.5 text-sm font-semibold text-white"
                        style={{ background: "var(--c-green)" }}
                      >
                        Confirmar compra
                      </button>
                      <button onClick={() => setCompletingId(null)}
                        className="grid h-10 w-10 place-items-center rounded-xl border border-border text-text-muted">
                        <X size={15} />
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Add item form */}
            <AnimatePresence>
              {addingShopping ? (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-4 space-y-2"
                >
                  <div className="flex gap-2">
                    <input
                      autoFocus
                      placeholder="Nome do item..."
                      value={newShopping.name}
                      onChange={(e) => setNewShopping((p) => ({ ...p, name: e.target.value }))}
                      onKeyDown={(e) => e.key === "Enter" && addShoppingItem()}
                      className="flex-1 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-c-green/60"
                    />
                    <input type="number" placeholder="Qtd" value={newShopping.qty}
                      onChange={(e) => setNewShopping((p) => ({ ...p, qty: e.target.value }))}
                      className="w-20 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none" />
                    <input placeholder="un" value={newShopping.unit}
                      onChange={(e) => setNewShopping((p) => ({ ...p, unit: e.target.value }))}
                      className="w-16 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none" />
                  </div>
                  <select
                    value={newShopping.stockId}
                    onChange={(e) => setNewShopping((p) => ({ ...p, stockId: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none"
                  >
                    <option value="">Sem vínculo com estoque</option>
                    {stock.map((s) => (
                      <option key={s.id} value={s.id}>{s.emoji} {s.name}</option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <button onClick={addShoppingItem}
                      className="flex-1 rounded-xl py-2.5 text-sm font-semibold text-white"
                      style={{ background: "var(--c-green)" }}>
                      Adicionar à lista
                    </button>
                    <button onClick={() => setAddingShopping(false)}
                      className="grid h-10 w-10 place-items-center rounded-xl border border-border text-text-muted">
                      <X size={15} />
                    </button>
                  </div>
                </motion.div>
              ) : (
                <button onClick={() => setAddingShopping(true)}
                  className="mt-3 flex w-full items-center gap-2 rounded-xl border border-dashed border-border px-4 py-3 text-sm text-text-muted hover:border-c-green/50 hover:text-c-green transition-colors">
                  <Plus size={15} /> Adicionar item à lista
                </button>
              )}
            </AnimatePresence>
          </Card>
        </>
      )}

      {/* ─── MEDIDAS ────────────────────────────────────────────────────────── */}
      {tab === "medidas" && (
        <>


          <Card>
            <div className="flex items-center justify-between">
              <SectionTitle>
                <span className="flex items-center gap-2">
                  <Scale size={15} style={{ color: "var(--c-green)" }} />
                  {todayMeasurement ? "Medidas de hoje (registradas)" : "Registrar medidas de hoje"}
                </span>
              </SectionTitle>
              <button
                onClick={exportNutritionData}
                className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-xs text-text-muted hover:text-text"
              >
                <Download size={13} /> Exportar para nutricionista
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                { key: "weight", label: "Peso", unit: "kg" },
                { key: "waist", label: "Cintura", unit: "cm" },
                { key: "hip", label: "Quadril", unit: "cm" },
                { key: "arm", label: "Braço", unit: "cm" },
                { key: "thigh", label: "Coxa", unit: "cm" },
              ].map(({ key, label, unit }) => (
                <div key={key}>
                  <label className="mb-1 block text-xs text-text-muted">{label} ({unit})</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="0.0"
                    value={(newM as Record<string, string>)[key]}
                    onChange={(e) => setNewM((p) => ({ ...p, [key]: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-c-green/60"
                  />
                </div>
              ))}
            </div>

            <button
              onClick={saveMeasurement}
              className="mt-4 w-full rounded-xl py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: "var(--c-green)" }}
            >
              {todayMeasurement ? "Atualizar medidas de hoje" : "Salvar medidas"}
            </button>
          </Card>

          {/* History */}
          {measurements.length > 0 && (
            <Card>
              <SectionTitle>Histórico de medidas</SectionTitle>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-text-muted">
                      <th className="pb-2 pr-4">Data</th>
                      <th className="pb-2 pr-4">Peso (kg)</th>
                      <th className="pb-2 pr-4">Cintura</th>
                      <th className="pb-2 pr-4">Quadril</th>
                      <th className="pb-2 pr-4">Braço</th>
                      <th className="pb-2">Coxa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {measurements.map((m) => (
                      <tr key={m.date} className={`border-b border-border/50 ${m.date === today ? "font-semibold" : ""}`}>
                        <td className="py-2 pr-4 text-text-muted">{formatDate(m.date)}</td>
                        <td className="py-2 pr-4">{m.weight ?? "—"}</td>
                        <td className="py-2 pr-4">{m.waist ? `${m.waist} cm` : "—"}</td>
                        <td className="py-2 pr-4">{m.hip ? `${m.hip} cm` : "—"}</td>
                        <td className="py-2 pr-4">{m.arm ? `${m.arm} cm` : "—"}</td>
                        <td className="py-2">{m.thigh ? `${m.thigh} cm` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
