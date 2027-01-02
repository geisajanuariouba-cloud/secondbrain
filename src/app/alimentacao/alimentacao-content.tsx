"use client";
import {useHealthReducedMotion} from "@/lib/use-health-motion";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Utensils, Flame, Package, ShoppingCart, Scale, Plus, X,
  Trash2, CheckCircle2, AlertTriangle, ChevronDown, ChevronUp,
  Pencil, Save, Download, Dumbbell, RotateCcw, Coffee, Sun, Moon, Apple, Zap, Soup, Pill, CalendarDays, History, Check, BookOpen,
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
function MealArt({id}:{id:string}) {
  const visual=mealVisuals[id as keyof typeof mealVisuals]??{icon:Utensils,color:"#688a7b",background:"#d5e5dd"};
  const Icon=visual.icon;
  return <div aria-hidden="true" className="relative isolate grid min-h-[106px] w-full place-items-center overflow-hidden rounded-[18px]" style={{background:`linear-gradient(145deg,${visual.background},color-mix(in srgb,${visual.background} 65%,white))`,color:visual.color}}>
    <div className="pointer-events-none absolute -right-6 -top-9 h-36 w-36 rounded-full border border-current opacity-15"/><div className="pointer-events-none absolute -bottom-10 -left-7 h-32 w-32 rounded-full border border-current opacity-10"/>
    <div className="absolute h-[90px] w-[90px] rounded-full bg-white/50 shadow-[0_9px_24px_-6px_#2222] ring-1 ring-white/80"/>
    <div className="absolute h-[73px] w-[73px] rounded-full border border-current opacity-20"/>
    <Icon className="relative drop-shadow-sm" size={38} strokeWidth={1.45}/>
  </div>;
}
function MealHistory({today,revision,period,setPeriod}:{today:string;revision:number;period:HealthPeriod;setPeriod:(p:HealthPeriod)=>void}) {
  const [end,setEnd]=useState(today);
  const [chosen,setChosen]=useState(today);
  const reduced=useHealthReducedMotion();
  useEffect(()=>{ if(!end)setEnd(today); if(!chosen)setChosen(today) },[today,end,chosen]);
  const daily=useMemo(()=>{
    const dates=storedHealthDates(["alimentacao-log-"]);
    return healthDates(period,end||today,dates[0]).map(d=>readMealDay(d,undefined,PLANS));
  },[period,end,today,revision]);
  const days=daily.filter(d=>d.recorded), meals=days.reduce((a,b)=>a+b.completedMeals,0);
  const chart=useMemo(()=>{
    if(daily.length<=31)return daily.map(d=>({key:d.date,date:d.date,value:d.completedMeals,recorded:d.recorded,label:new Date(d.date+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"})}));
    const groups=new Map<string,{count:number;known:number;date:string}>();
    for(const day of daily){const key=day.date.slice(0,daily.length>732?4:7), g=groups.get(key)??{count:0,known:0,date:day.date};g.count+=day.completedMeals;if(day.recorded){g.known++;g.date=day.date;}groups.set(key,g)}
    return [...groups].map(([key,g])=>({key,date:g.date,value:g.count,recorded:g.known>0,label:key.length===4?key:new Date(key+"-01T12:00:00").toLocaleDateString("pt-BR",{month:"short"})}));
  },[daily]);
  const max=Math.max(1,...chart.map(c=>c.value)), detail=readMealDay(chosen||today,undefined,PLANS);
  return <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
    <section className="rounded-[26px] bg-surface p-5 ring-1 ring-border/60 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="flex items-center gap-2 font-bold"><History size={18} style={{color:"var(--c-green)"}}/> Refeições registradas</h3><div className="flex rounded-xl bg-surface-2 p-1 text-xs">{periodOptions.map(p=><button key={p.id} aria-pressed={period===p.id} onClick={()=>setPeriod(p.id)} className={`rounded-lg px-2 py-2 sm:px-3 ${period===p.id?"bg-surface font-bold shadow-sm":"text-text-muted"}`}>{p.label}</button>)}</div></div>
      <label className="mt-3 inline-flex items-center gap-2 text-xs text-text-muted"><CalendarDays size={16}/> Até <input type="date" aria-label="Data final do histórico" max={today} value={end} onChange={e=>{if(e.target.value){setEnd(e.target.value);setChosen(e.target.value)}}} className="rounded-xl bg-surface-2 px-2 py-2 text-text"/></label>
      <div className="mt-4 grid grid-cols-3 gap-2">{[{label:"Refeições",value:meals},{label:"Dias registrados",value:days.length},{label:"Média / dia",value:days.length?(meals/days.length).toFixed(1).replace(".",","):"—"}].map(k=><div key={k.label} className="rounded-2xl bg-surface-2 p-3"><p className="text-xs text-text-muted">{k.label}</p><p className="mt-1 text-2xl font-bold tracking-tight" style={{color:"var(--c-green)"}}>{k.value}</p></div>)}</div>
      <div className="relative mt-6 h-[205px] overflow-x-auto"><div className="flex h-full min-w-full items-end gap-1 pb-7" style={{minWidth:chart.length>16?chart.length*22:undefined}}>
        {chart.map((d,i)=><button title={d.label+" · "+(d.recorded?d.value+" refeições":"sem registro")} aria-label={d.label+" · "+(d.recorded?d.value+" refeições":"sem registro")} onClick={()=>setChosen(d.date)} className="group relative flex h-full flex-1 items-end" key={d.key}><motion.div initial={{height:0}} animate={{height:d.recorded?Math.max(2,d.value/max*100)+"%":"2px"}} transition={{duration:reduced?0:.48,delay:reduced?0:Math.min(i*.015,.15)}} className="w-full rounded-t-lg group-hover:opacity-75" style={{background:d.recorded?"linear-gradient(#b0d7b9,#5b9b74)":"var(--border)"}}/>{(chart.length<=16||i%5===0)&&<span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[9px] whitespace-nowrap text-text-muted">{d.label}</span>}</button>)}
      </div></div>
      {days.length===0&&<p className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-text-muted">Sem registros nesse período.</p>}
      <p className="mt-2 text-xs text-text-muted">Selecione uma barra para abrir o diário. Períodos longos agrupam refeições por mês ou ano.</p>
    </section>
    <section className="rounded-[26px] bg-surface p-5 ring-1 ring-border/60 sm:p-6">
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
      window.dispatchEvent(new CustomEvent("health-data-change",{detail:{area:"nutrition",date:today}}));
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
  };
  const saveDifferent=(mealId:string)=>{
    const form=differentForms[mealId];
    if(!form?.description.trim())return;
    const previous=mealLogs[mealId];
    restoreStock(previous);
    const customMacros=parseOptionalMacros(form);
    setMealLogs(prev=>({...prev,[mealId]:{done:true,usedPlan:false,doneAt:new Date().toISOString(),customDescription:form.description.trim(),customMacros,legacyStockHandled:previous?.legacyStockHandled||!!(previous?.usedPlan&&previous.done&&!previous.stockDebits)}}));
    setDifferentMode(null);
  };
  const addFreeMeal=()=>{
    if(!freeMeal.trim())return;
    const id="livre-"+(typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():Date.now());
    setMealLogs(prev=>({...prev,[id]:{done:true,usedPlan:false,doneAt:new Date().toISOString(),customDescription:freeMeal.trim()}}));
    setFreeMeal("");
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

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        headingLevel={2}
        title="Alimentação"
        subtitle="Plano, diário e estoque integrados"
        icon={<Utensils size={24} />}
        accent="var(--c-green)"
        action={
          <Badge color="var(--c-green)">{todayStats.completedMeals} refeições registradas</Badge>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(["hoje", "historico", "estoque", "compras", "medidas"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold capitalize transition-all"
            style={{
              background: tab === t ? "color-mix(in srgb, var(--c-green) 18%, transparent)" : "transparent",
              color: tab === t ? "var(--c-green)" : "var(--text-secondary)",
              border: tab === t ? "1px solid color-mix(in srgb, var(--c-green) 35%, transparent)" : "1px solid var(--border)",
            }}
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
          <section className="relative isolate overflow-hidden rounded-[28px] bg-[#16392f] p-5 text-[#e9fff1] sm:p-7">
            <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_80%_0%,#396e55,transparent_60%),linear-gradient(120deg,#254c3b,#17372f)]"/>
            <div className="grid items-center gap-5 md:grid-cols-[1fr_auto]">
              <div>
                <p className="text-xs uppercase tracking-[.18em] text-[#c2e1ce]">Diário alimentar</p>
                <div className="mt-3 flex flex-wrap items-end gap-3"><motion.p key={todayStats.completedMeals} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} className="text-5xl font-bold tracking-tight tabular-nums sm:text-6xl">{todayStats.completedMeals}</motion.p><span className="pb-1 text-sm text-[#c2e1ce]">refeições registradas</span></div>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  {meals.filter(m=>m.id!=="suplementacao").map((m,i)=>{const Icon=mealVisuals[m.id as keyof typeof mealVisuals]?.icon??Utensils;return <motion.span key={m.id} initial={{opacity:0,scale:.9}} animate={{opacity:1,scale:1}} transition={{delay:reduced?0:i*.045}} title={m.name} className={`grid h-11 w-11 place-items-center rounded-full ring-1 ${mealLogs[m.id]?.done?"bg-[#c9e8cb] text-[#234b37] ring-[#c9e8cb]":"bg-white/10 text-[#c2e1ce] ring-white/15"}`}><Icon size={18}/></motion.span>})}
                </div>
              </div>
              <div className="relative hidden h-36 w-36 place-items-center rounded-full bg-white/[.07] ring-1 ring-white/20 md:grid">
                <div className="absolute h-28 w-28 rounded-full ring-1 ring-white/20"/><div className="absolute h-20 w-20 rounded-full bg-[#c9e8cb]/20"/>
                <Utensils size={43} strokeWidth={1.3} className="relative text-[#a5d0b0]"/>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-2 border-t border-white/15 pt-4">
              <button className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-3 text-sm font-semibold" onClick={()=>{setIsTrainingDay(!isTrainingDay);localStorage.setItem(`alimentacao-training-${today}`,String(!isTrainingDay))}} aria-pressed={isTrainingDay}><Dumbbell size={15}/>{isTrainingDay?"Dia de treino ativo":"Dia de treino"}{isTrainingDay&&<Check size={14}/>}</button>
              <button onClick={()=>setShowNutrition(v=>!v)} aria-expanded={showNutrition} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm"><BookOpen size={15}/> Valores nutricionais</button>
              <button onClick={()=>setTab("historico")} className="ml-auto flex items-center gap-2 rounded-xl bg-[#c9e8cb] px-4 py-2 text-sm font-semibold text-[#284a38]"><History size={15}/> Histórico</button>
            </div>
            <AnimatePresence>{showNutrition&&<motion.div initial={{height:0,opacity:0}} animate={{height:"auto",opacity:1}} exit={{height:0,opacity:0}} className="overflow-hidden">
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{[{label:"Energia declarada",value:consumedMacros.kcal,unit:"kcal",color:"#c9e8cb"},{label:"Proteína",value:consumedMacros.p,unit:"g",color:"#8dcabf"},{label:"Carboidrato",value:consumedMacros.c,unit:"g",color:"#eed6a3"},{label:"Gordura",value:consumedMacros.g,unit:"g",color:"#d0c0e8"}].map(v=><div key={v.label} className="min-w-0 rounded-xl bg-white/10 p-3"><span className="block h-1 rounded-full" style={{background:v.color}}/><p className="mt-2 text-xs text-[#c2e1ce]">{v.label}</p><p className="text-xl font-bold">{todayStats.macroKnownCount?v.value:"—"} {v.unit}</p></div>)}</div>
              <p className="mt-2 text-xs text-[#c2e1ce]">Apenas informações do plano salvo ou declaradas. Entradas sem dados não recebem estimativa.</p>
            </motion.div>}</AnimatePresence>
          </section>
          <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-bold tracking-tight">Seu plano e diário</h3><span className="text-xs text-text-muted">Registre de acordo com sua rotina.</span></div>
          <div className="grid items-start grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {meals.map((meal,i)=>{
              const log=mealLogs[meal.id], isDone=!!log?.done, isExpanded=expanded===meal.id, isDifferent=differentMode===meal.id;
              const form=differentForms[meal.id]??{description:"",kcal:"",p:"",c:"",g:""};
              return <motion.article layout={!reduced} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:reduced?0:i*.025}} key={meal.id} className="overflow-hidden rounded-[23px] bg-surface p-3 ring-1 ring-border/70 shadow-sm">
                <button className="block w-full text-left" onClick={()=>setExpanded(isExpanded?null:meal.id)} aria-expanded={isExpanded} aria-label={meal.name+" — detalhes"}><MealArt id={meal.id}/></button>
                <div className="mt-3 flex items-start justify-between gap-2">
                  <div className="min-w-0"><button className="font-bold text-left leading-tight hover:text-primary" onClick={()=>setExpanded(isExpanded?null:meal.id)}>{meal.name}</button>
                  <p className="text-xs mt-1 text-text-muted">{meal.optional?"Opcional":meal.onlyTraining?"Plano de treino":"Plano salvo"}{isDone?" · Registrado":""}</p></div>
                  <motion.button whileTap={reduced?undefined:{scale:.9}} onClick={()=>markDone(meal.id)} aria-label={isDone?"Desfazer "+meal.name:"Registrar "+meal.name} aria-pressed={isDone} className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-colors ${isDone?"bg-[#bce5c8] text-[#266040]":"bg-surface-2 hover:bg-[#bce5c8] text-text-muted"}`}><Check size={21} strokeWidth={isDone?2.7:1.6}/></motion.button>
                </div>
                {isDone&&!log.usedPlan&&log.customDescription&&<p className="mt-2 rounded-lg bg-surface-2 p-2 text-xs text-text-secondary break-words">{log.customDescription}</p>}
                <div className="mt-3 flex gap-2">
                  <button onClick={()=>setExpanded(isExpanded?null:meal.id)} className="flex min-h-10 flex-1 items-center justify-center gap-1 rounded-lg bg-surface-2 px-2 text-xs font-semibold text-text-secondary">{isExpanded?"Fechar":"Ingredientes"}{isExpanded?<ChevronUp size={14}/>:<ChevronDown size={14}/>}</button>
                  <button onClick={()=>{setExpanded(meal.id);setDifferentMode(meal.id)}} className="min-h-10 flex-1 rounded-lg border border-border px-2 text-xs font-semibold text-text-secondary hover:text-primary">Comi diferente</button>
                </div>
                <AnimatePresence>{isExpanded&&<motion.div initial={{height:0,opacity:0}} animate={{height:"auto",opacity:1}} exit={{height:0,opacity:0}} className="overflow-hidden">
                  <div className="mt-3 rounded-xl bg-surface-2 p-2">
                    <p className="px-1 text-xs font-semibold text-text-muted">Itens do plano existente</p>
                    <div className="mt-1 space-y-1">{meal.items.map(item=><div key={item.name} className="flex flex-wrap items-center justify-between gap-1 rounded-lg bg-surface px-2 py-2 text-xs"><span className="min-w-0">{item.name}</span><span className="text-text-muted">{item.qty}</span></div>)}</div>
                  </div>
                  {isDifferent&&<div className="mt-3 space-y-2 rounded-xl border border-border p-3">
                    <p className="text-xs font-semibold">O que você comeu?</p>
                    <textarea aria-label="Descrição da refeição" autoFocus rows={2} placeholder="Descreva sua refeição" value={form.description} onChange={e=>setDifferentForms(p=>({...p,[meal.id]:{...form,description:e.target.value}}))} className="w-full resize-none rounded-lg bg-surface-2 p-3 text-sm outline-none"/>
                    <details className="text-xs"><summary className="cursor-pointer text-text-muted">Informações nutricionais (opcional)</summary><div className="grid grid-cols-2 gap-2 mt-2">{[{key:"kcal",label:"kcal"},{key:"p",label:"Proteína (g)"},{key:"c",label:"Carboidratos (g)"},{key:"g",label:"Gordura (g)"}].map(({key,label})=><label key={key} className="text-text-muted">{label}<input min={0} type="number" step="any" value={(form as Record<string,string>)[key]} onChange={e=>setDifferentForms(p=>({...p,[meal.id]:{...form,[key]:e.target.value}}))} className="mt-1 w-full rounded-lg bg-surface-2 p-2 text-text"/></label>)}</div><p className="mt-1">Sem dados completos, o registro fica apenas descritivo.</p></details>
                    <div className="flex gap-2"><button onClick={()=>saveDifferent(meal.id)} disabled={!form.description.trim()} className="flex-1 min-h-10 rounded-xl bg-[#c1dfc8] text-[#214834] text-sm font-bold disabled:opacity-40">Salvar registro</button><button aria-label="Cancelar refeição personalizada" onClick={()=>setDifferentMode(null)} className="grid w-10 place-items-center rounded-xl bg-surface-2"><X size={16}/></button></div>
                  </div>}
                </motion.div>}</AnimatePresence>
              </motion.article>
            })}
          </div>
          <section className="rounded-[24px] bg-surface p-4 ring-1 ring-border/60 sm:p-5">
            <h3 className="font-bold">Refeições livres</h3>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();addFreeMeal()}}><input aria-label="Outra refeição" placeholder="Ex.: café com leite" value={freeMeal} onChange={e=>setFreeMeal(e.target.value)} className="min-w-[140px] flex-1 rounded-xl bg-surface-2 p-3 text-sm outline-none"/><button disabled={!freeMeal.trim()} className="flex min-h-11 items-center gap-2 rounded-xl bg-[#c1dfc8] px-4 text-sm font-semibold text-[#214834] disabled:opacity-40"><Plus size={15}/> Registrar</button></form>
            <div className="mt-3 grid gap-2 md:grid-cols-2">{Object.entries(mealLogs).filter(([id,l])=>!MEAL_PLAN.some(m=>m.id===id)&&l.done).map(([id,log])=><div key={id} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3"><Coffee size={17}/><p className="flex-1 text-sm break-words">{log.customDescription??"Refeição"}</p><button aria-label="Desfazer refeição livre" className="grid h-9 w-9 place-items-center rounded-lg" onClick={()=>resetMeal(id)}><X size={15}/></button></div>)}</div>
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stock.map((s) => {
              const isLow = s.current <= s.alertAt;
              const isEditing = editingStock === s.id;
              const pctFull = s.weeklyNeeded > 0 ? pct(s.current, s.weeklyNeeded) : 100;
              const alreadyInList = shopping.some((i) => i.stockId === s.id && !i.done);

              return (
                <Card key={s.id} className={isLow ? "border-warning/40" : ""}>
                  <div className="flex items-start gap-2">
                    <span className="text-xl">{s.emoji}</span>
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
                        <ProgressBar value={pctFull} color={isLow ? "var(--warning)" : "var(--c-green)"} />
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
