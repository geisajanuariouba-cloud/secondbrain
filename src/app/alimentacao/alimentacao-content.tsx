"use client";
import {useHealthData} from "@/lib/health-example";
import "./nutrition-studio.css";
import "./nutrition-optimio.css";
import "./nutrition-planner.css";
import "./nutrition-kitchen.css";
import "./nutrition-reference.css";
import FoodAssistantPanel from "./food-assistant-panel";
import {readFoodDrafts,saveFoodDrafts,validFoodTime,type FoodPlanDraft,type FoodPlanDrafts,type FoodDayDraftRow} from "@/lib/health-food-assistant";
import { playHealthFeedback } from "@/lib/health-feedback";
import {useHealthReducedMotion} from "@/lib/use-health-motion";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Utensils, Flame, Package, ShoppingCart, Scale, Plus, X,
  Trash2, CheckCircle2, AlertTriangle, ChevronDown, ChevronUp,
  Pencil, Save, Download, Dumbbell, RotateCcw, Coffee, Sun, Moon, Apple, Zap, Soup, Pill, CalendarDays, History, Check, BookOpen, ChevronLeft, ChevronRight, Activity, Clock,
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
import { healthDates, storedHealthDates, shiftHealthDate, type HealthPeriod } from "@/lib/health-water";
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
function IngredientPhoto({name}:{name:string}){const n=name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");const match=[[/arroz/,0],[/feijao/,1],[/musculo moido|carne moida/,2],[/legumes.*cenoura.*abobora.*inhame/,3],[/alface/,4],[/suco natural/,5],[/frango/,6],[/cafe.*leite/,7],[/ovo.*mexido/,8],[/banana/,9],[/mamao.*morango|morango.*mamao/,10],[/pao.*queijo/,11]].find(([r])=>(r as RegExp).test(n));if(!match)return <span className="fr-ingredient-empty" aria-hidden="true"><Utensils size={19}/></span>;return <span className="fr-ingredient-photo" aria-hidden="true" style={{backgroundImage:`url(/health/food-r9-ingredient-${match[1]}.webp)`}}/>}
function MealArt({id,feature=false}:{id:string;feature?:boolean}) {
  const imageId=Object.hasOwn(mealVisuals,id)?id:"almoco";
  if(mealPhotoPositions[imageId]){
    return <div aria-hidden="true" className={`ns-photo-art ${feature?"ns-photo-feature":""}`} style={{backgroundImage:`url(/health/${feature&&imageId==="almoco"?"food-r9-lunch":"food-r5-"+(imageId==="ceia"?"lanche-manha":imageId)}.webp)`}}/>;
  }
  return <img src={`/health/food-${imageId}.svg`} alt="" aria-hidden="true" loading="lazy" decoding="async" width={400} height={348}/>;
}
function MealHistory({today,revision,period,setPeriod}:{today:string;revision:number;period:HealthPeriod;setPeriod:(p:HealthPeriod)=>void}) {
  const {storage:localStorage}=useHealthData();
  const [end,setEnd]=useState(today);
  const [chosen,setChosen]=useState(today);
  const reduced=useHealthReducedMotion();
  useEffect(()=>{if(!end)setEnd(today);if(!chosen)setChosen(today)},[today,end,chosen]);
  const daily=useMemo(()=>{const dates=storedHealthDates(["alimentacao-log-"],localStorage);return healthDates(period,end||today,dates[0]).map(d=>readMealDay(d,localStorage,PLANS))},[period,end,today,revision,localStorage]);
  const days=daily.filter(d=>d.recorded), meals=days.reduce((a,b)=>a+b.completedMeals,0);
  const hours=[{name:"Manhã",from:0,to:12,count:0},{name:"Tarde",from:12,to:18,count:0},{name:"Noite",from:18,to:24,count:0}];
  const types=new Map<string,number>();
  for(const day of days)for(const [id,entry] of Object.entries(day.logs)){if(!entry?.done||id==="suplementacao")continue;const type=entry.usedPlan?MEAL_PLAN.find(m=>m.id===id)?.name??"Outro registro":"Refeições livres";types.set(type,(types.get(type)??0)+1);if(entry.doneAt){const date=new Date(entry.doneAt);if(Number.isFinite(date.valueOf())){const h=date.getHours(),bucket=hours.find(g=>h>=g.from&&h<g.to);if(bucket)bucket.count++}}}
  const timed=hours.reduce((sum,h)=>sum+h.count,0);
  const chart=useMemo(()=>{
    if(daily.length<=31)return daily.map(d=>({key:d.date,date:d.date,value:d.completedMeals,recorded:d.recorded,label:new Date(d.date+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"})}));
    const groups=new Map<string,{count:number;known:number;date:string}>();
    for(const day of daily){const key=day.date.slice(0,daily.length>732?4:7), g=groups.get(key)??{count:0,known:0,date:day.date};g.count+=day.completedMeals;if(day.recorded){g.known++;g.date=day.date;}groups.set(key,g)}
    return [...groups].map(([key,g])=>({key,date:g.date,value:g.count,recorded:g.known>0,label:key.length===4?key:new Date(key+"-01T12:00:00").toLocaleDateString("pt-BR",{month:"short"})}));
  },[daily]);
  const max=Math.max(1,...chart.map(c=>c.value)), detail=readMealDay(chosen||today,localStorage,PLANS);
  return <div className="fp-history-grid">
    <section className="fp-history-tile">
      <div className="fp-history-heading"><h3>Refeições registradas</h3><div className="fp-history-period">{periodOptions.map(p=><button key={p.id} aria-pressed={period===p.id} onClick={()=>{setPeriod(p.id);playHealthFeedback("select")}}>{p.label}</button>)}</div></div>
      <label className="fp-history-date"><CalendarDays size={15}/> Até <input type="date" aria-label="Data final do histórico" max={today} value={end} onChange={e=>{if(e.target.value&&e.target.value<=today){setEnd(e.target.value);setChosen(e.target.value);playHealthFeedback("select")}}}/></label>
      <div className="fp-history-ribbon">{[{label:"Refeições",value:meals},{label:"Dias registrados",value:days.length},{label:"Tipos no diário",value:types.size}].map(k=><div key={k.label}><small>{k.label}</small><strong>{k.value}</strong></div>)}</div>
      <div className="fp-history-chart"><div className="fp-history-chart-inner" style={{minWidth:chart.length>16?chart.length*25:undefined}}>
        {chart.map((d,i)=><button title={d.label+" · "+(d.recorded?d.value+" refeições":"sem registro")} aria-label={d.label+" · "+(d.recorded?d.value+" refeições":"sem registro")} aria-current={chosen===d.date} onClick={()=>{setChosen(d.date);playHealthFeedback("select")}} className="fp-history-column" key={d.key}><div className="fp-history-stack">{Array.from({length:8},(_,j)=>{const fraction=Math.max(0,Math.min(1,d.value/max*8-j));return <i key={j} className={d.recorded?"":"missing"}>{d.recorded&&<motion.span initial={{height:0}} animate={{height:fraction*100+"%"}} transition={{duration:reduced?0:.38,delay:reduced?0:Math.min(.15,(j+i)*.014)}}/>}</i>})}</div>{(chart.length<=16||i%5===0)&&<small>{d.label}</small>}</button>)}
      </div></div>
      <p className="text-xs text-text-muted">{days.length===0?"Sem registros nesse período.":daily.length>31?"Refeições agrupadas por mês ou ano.":"Selecione um dia para abrir o diário."} Escala até {max} registros.</p>
    </section>
    <section className="fp-history-tile">
      <div className="fp-history-heading"><h3>Horários registrados</h3><Clock size={17}/></div>
      <div className="fp-history-times">{hours.map(h=><div key={h.name}><span>{h.name}</span><i><motion.b initial={{width:0}} animate={{width:(timed?h.count/timed*100:0)+"%"}} transition={{duration:reduced?0:.35}}/></i><strong>{timed?h.count:"—"}</strong></div>)}</div>
      <p className="text-[10px] text-text-muted">A distribuição inclui apenas registros com horário; não é uma avaliação alimentar.</p>
      <div className="fp-history-heading mt-2"><h3>Tipos de refeição</h3><span className="text-xs text-text-muted">{types.size}</span></div>
      <div className="fp-history-type-list">{[...types].sort((a,b)=>b[1]-a[1]).map(([type,count])=><div key={type}><span>{type}</span><strong>{count}</strong></div>)}{!types.size&&<p className="text-xs text-text-muted">Sem registros neste período.</p>}</div>
    </section>
    <section className="fp-history-tile fp-history-diary">
      <div className="fp-history-heading"><h3>Diário de refeições</h3><input aria-label="Data do diário de alimentação" value={chosen} type="date" max={today} onChange={e=>{if(e.target.value){setChosen(e.target.value);playHealthFeedback("select")}}}/></div>
      <div className="fp-history-records">{Object.entries(detail.logs).filter(([,log])=>log?.done).map(([id,log])=>{const meal=MEAL_PLAN.find(m=>m.id===id);return <div key={id}><div className="fp-thumb"><MealArt id={id}/></div><div><b>{meal?.name??"Refeição livre"}</b><small>{log.usedPlan?"Registro do plano":log.customDescription??"Registro personalizado"}</small></div><span>{log.doneAt?new Date(log.doneAt).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"—"}</span></div>})}{!detail.recordedMeals&&<p className="text-sm text-text-muted">Nenhuma refeição registrada neste dia.</p>}</div>
      {detail.macroKnownCount>0&&<details className="text-xs text-text-muted"><summary>Dados nutricionais já registrados neste dia</summary><p className="mt-2">{detail.macros.kcal} kcal · {detail.macros.p} g de proteína · {detail.macros.c} g de carboidratos · {detail.macros.g} g de gordura. Entradas sem dados não são estimadas.</p></details>}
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

type Tab = "geral" | "hoje" | "historico" | "estoque" | "compras";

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

  const [tab, setTab] = useState<Tab>("geral");
  const [detailDate,setDetailDate]=useState(today);
  const [assistantOpen,setAssistantOpen]=useState(false);

  // ── Hoje ──────────────────────────────────────────────────────────────────
  const [mealLogs, setMealLogs] = useState<Record<string, ExtendedMealLog>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [differentMode, setDifferentMode] = useState<string | null>(null);
  const [differentForms, setDifferentForms] = useState<Record<string, DifferentForm>>({});
  const [isTrainingDay, setIsTrainingDay] = useState(false);
  const [historyRevision,setHistoryRevision]=useState(0);
  const [period,setPeriod]=useState<HealthPeriod>("week");
  const [loadedDay,setLoadedDay]=useState("");

  const [freeMeal,setFreeMeal]=useState("");
  const [planDrafts,setPlanDrafts]=useState<FoodPlanDrafts>({});
  const [editorDraft,setEditorDraft]=useState<{time:string;note:string}>({time:"",note:""});
  const [stockConfirmed,setStockConfirmed]=useState(false);
  const [planNotice,setPlanNotice]=useState("");
  const [mealSaveError,setMealSaveError]=useState("");
  const pendingFeedback=useRef<"success"|"tap"|null>(null);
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


  // ─── Persist helpers ────────────────────────────────────────────────────────

  const saveStock = useCallback((s: StockItem[]) => {
    localStorage.setItem("alimentacao-stock", JSON.stringify(s));
    // Do not treat a template copied by automatic stock deduction as verified availability.
    if(!stockConfirmed&&localStorage.getItem("health-food-stock-confirmed-v1")===null)localStorage.setItem("health-food-stock-confirmed-v1","false");
  }, [localStorage,stockConfirmed]);

  const saveShopping = useCallback((s: FoodShoppingItem[]) => {
    localStorage.setItem("alimentacao-shopping", JSON.stringify(s));
  }, [localStorage]);

  // ─── Load state ────────────────────────────────────────────────────────────

  useEffect(() => {
    const rawLog = localStorage.getItem(`alimentacao-log-${today}`);
    setMealLogs(rawLog ? JSON.parse(rawLog) : {});
    setLoadedDay(today);

    const rawStock = localStorage.getItem("alimentacao-stock");
    setStock(rawStock ? JSON.parse(rawStock) : structuredClone(INITIAL_STOCK));
    setStockConfirmed(!!rawStock&&localStorage.getItem("health-food-stock-confirmed-v1")!=="false");
    setPlanDrafts(readFoodDrafts(today,localStorage));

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
      try{
        localStorage.setItem(key,raw);
        if(!example)window.dispatchEvent(new CustomEvent("health-data-change",{detail:{area:"nutrition",date:today}}));
        setHistoryRevision(r=>r+1);setMealSaveError("");
        if(pendingFeedback.current)playHealthFeedback(pendingFeedback.current);
      }catch{setMealSaveError("Não foi possível salvar a refeição neste momento. Revise antes de continuar.")}
      pendingFeedback.current=null;
    }
  }, [mealLogs, today,loadedDay]);

  // ─── Macros ────────────────────────────────────────────────────────────────

  const todayStats = mealDayFromLogs(today,mealLogs,PLANS);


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
    pendingFeedback.current="tap";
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
    if(!log?.legacyStockHandled&&stockConfirmed){
      const next=stock.map(item=>{const debit=meal.items.filter(i=>i.stockId===item.id).reduce((acc,i)=>acc+(i.deduct??0),0);const taken=Math.min(item.current,debit);if(taken>0)stockDebits[item.id]=taken;return {...item,current:Math.max(0,item.current-taken)}});
      commitStock(next);maybeAddShopping(next);
    }
    pendingFeedback.current="success";
    setMealLogs(prev=>({...prev,[mealId]:{done:true,usedPlan:true,doneAt:new Date().toISOString(),stockDebits,legacyStockHandled:log?.legacyStockHandled}}));
    setDifferentMode(null);
  };
  const saveDifferent=(mealId:string)=>{
    const form=differentForms[mealId];
    if(!form?.description.trim())return;
    const previous=mealLogs[mealId];
    restoreStock(previous);
    const customMacros=parseOptionalMacros(form)??previous?.customMacros;
    pendingFeedback.current="success";
    setMealLogs(prev=>({...prev,[mealId]:{done:true,usedPlan:false,doneAt:new Date().toISOString(),customDescription:form.description.trim(),customMacros,legacyStockHandled:previous?.legacyStockHandled||!!(previous?.usedPlan&&previous.done&&!previous.stockDebits)}}));
    setDifferentMode(null);
  };
  const addFreeMeal=()=>{
    if(!freeMeal.trim())return;
    const id="livre-"+(typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():Date.now());
    pendingFeedback.current="success";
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
  const meals = isTrainingDay ? MEAL_PLAN : MEAL_PLAN.filter((m) => !m.onlyTraining);

  const orderedMeals=useMemo(()=>[...meals].sort((a,b)=>(planDrafts[a.id]?.time??a.time).localeCompare(planDrafts[b.id]?.time??b.time)),[meals,planDrafts]);
  const featuredMeal=orderedMeals.find(m=>m.id===expanded)??orderedMeals.find(m=>m.id==="almoco")??orderedMeals[0];
  const currentId=featuredMeal?.id??"";
  const selectedLog=mealLogs[currentId];
  const currentDone=!!selectedLog?.done;
  const currentForm=differentForms[currentId]??{description:"",kcal:"",p:"",c:"",g:""};
  useEffect(()=>{setEditorDraft({time:planDrafts[currentId]?.time??featuredMeal?.time??"",note:planDrafts[currentId]?.note??""})},[currentId,planDrafts]);
  const chooseMeal=(id:string)=>{if(id===currentId)return;playHealthFeedback("select");setExpanded(id);setDifferentMode(null);setPlanNotice("")};
  const moveMeal=(dir:number)=>{if(!orderedMeals.length)return;const index=orderedMeals.findIndex(m=>m.id===currentId);const selected=orderedMeals[(index+dir+orderedMeals.length)%orderedMeals.length];chooseMeal(selected.id)};
  const openDifferent=(id:string)=>{playHealthFeedback("open");setExpanded(id);setDifferentMode(id);const previous=mealLogs[id];if(previous?.customDescription&&!differentForms[id])setDifferentForms(p=>({...p,[id]:{description:previous.customDescription??"",kcal:previous.customMacros?.kcal?.toString()??"",p:previous.customMacros?.p?.toString()??"",c:previous.customMacros?.c?.toString()??"",g:previous.customMacros?.g?.toString()??""}}))};
  const commitPlan=(id:string,patch:FoodPlanDraft,notify=true)=>{
    if(!id||!orderedMeals.some(m=>m.id===id))return false;
    const next={...planDrafts,[id]:{...planDrafts[id],...patch,note:((patch.note??planDrafts[id]?.note)??"").slice(0,600)}};
    if(!saveFoodDrafts(today,next,localStorage)){setPlanNotice("Não foi possível salvar o planejamento.");return false}
    setPlanDrafts(next);
    setEditorDraft({time:next[id].time??featuredMeal?.time??"",note:next[id].note??""});
    if(notify)playHealthFeedback("success");
    setPlanNotice("Planejamento salvo.");
    return true;
  };
  const useAssistantDraft=(patch:FoodPlanDraft)=>{
    if(currentId==="suplementacao")return false;
    const previous=editorDraft.note.trim();
    const note=patch.note?((previous&&!previous.includes(patch.note)?previous+"\n":"")+patch.note).slice(0,600):editorDraft.note;
    return commitPlan(currentId,{time:patch.time??editorDraft.time,note},false);
  };
  const useAssistantDay=(rows:FoodDayDraftRow[])=>{
    const next={...planDrafts};
    const allowed=new Set(orderedMeals.filter(m=>m.id!=="suplementacao"&&!mealLogs[m.id]?.done).map(m=>m.id));
    for(const row of rows){if(!allowed.has(row.id)||!validFoodTime(row.time)||typeof row.note!=="string")return false;next[row.id]={time:row.time,note:row.note.slice(0,600)}}
    if(!rows.length||!saveFoodDrafts(today,next,localStorage))return false;
    setPlanDrafts(next);setPlanNotice("Rascunho do dia salvo.");
    return true;
  };
  const recentDays=healthDates("week",today).map(d=>loadedDay?readMealDay(d,localStorage,PLANS):mealDayFromLogs(d,{},PLANS,false));
  const openDay=(date=today)=>{setDetailDate(date);setTab("hoje");playHealthFeedback("open")};
  const editedTime=editorDraft.time!== (planDrafts[currentId]?.time??featuredMeal?.time??"")||editorDraft.note!== (planDrafts[currentId]?.note??"");

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="nutrition-studio space-y-6">
      {/* Tabs */}
      {tab!=="hoje"&&<div className="ns-tabs" role="tablist" aria-label="Alimentação">
        {(["geral", "hoje", "historico", "estoque", "compras"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => {playHealthFeedback("select");setTab(t);if(t==="hoje")setDetailDate(today)}}
            className="ns-tab"
            role="tab"
            aria-selected={tab===t}
          >
            {t === "geral" && <Activity size={14} />}{t === "hoje" && <Utensils size={14} />}
            {t === "historico" && <History size={14} />}
            {t === "estoque" && <Package size={14} />}
            {t === "compras" && <ShoppingCart size={14} />}

            {t === "geral" ? "Visão geral" : t === "historico" ? "Tendências" : t==="hoje"?"Dia":t.charAt(0).toUpperCase() + t.slice(1)}
            {t === "estoque" && stockConfirmed && alertCount > 0 && (
              <span className="ml-1 rounded-full bg-warning px-1.5 py-0.5 text-[10px] font-bold text-white">{alertCount}</span>
            )}
            {t === "compras" && pendingShopping > 0 && (
              <span className="ml-1 rounded-full bg-c-pink px-1.5 py-0.5 text-[10px] font-bold text-white">{pendingShopping}</span>
            )}
          </button>
        ))}
      </div>}

      {tab==="geral"&&<div className="kitchen-overview ko-mosaic"><section className="ko-feature"><div><small>PLANEJAMENTO DE HOJE</small><h3>Hoje</h3><p>{todayStats.completedMeals} {todayStats.completedMeals===1?"refeição registrada":"refeições registradas"}</p><div className="ko-dots">{orderedMeals.filter(m=>m.id!=="suplementacao").map(m=><i key={m.id} title={m.name} className={mealLogs[m.id]?.done?"done":""}/>)}</div><button onClick={()=>openDay()}>Abrir meu dia <ChevronRight size={19}/></button></div><div className="ko-hero-art"><MealArt id="almoco" feature/></div></section><section className="ko-week-diary"><div className="ko-title"><h3>Meu diário semanal</h3><button onClick={()=>setTab("historico")}><CalendarDays size={16}/> Histórico <ChevronRight size={15}/></button></div><div className="ko-diary-days">{recentDays.map(d=><button key={d.date} onClick={()=>openDay(d.date)} aria-label={d.date+" · "+(d.recorded?d.completedMeals+" refeições":"Sem registro")}><b>{new Date(d.date+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short"})}</b><small>{new Date(d.date+"T12:00:00").toLocaleDateString("pt-BR",{day:"numeric",month:"short"})}</small><div>{Object.entries(d.logs).filter(([id,l])=>id!=="suplementacao"&&l?.done).slice(0,3).map(([id,l])=><span key={id} title={l.usedPlan?"Ilustração da refeição do plano":l.customDescription??"Registro personalizado"}>{l.usedPlan?<MealArt id={id}/>:<Coffee size={21}/>}</span>)}{!d.completedMeals&&<span className="ko-empty-meal">—</span>}</div></button>)}</div><p>Imagens ilustram apenas refeições registradas do plano.</p></section><section className="ko-week"><div className="ko-title"><h3>Registros de refeições na semana</h3><button onClick={()=>setTab("historico")}>Tendências <ChevronRight size={15}/></button></div><div className="ko-week-chart">{recentDays.map(d=><button key={d.date} onClick={()=>openDay(d.date)} aria-label={d.date+" · gráfico"}><small>{new Date(d.date+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short"})}</small><div className="ko-week-bar"><motion.i initial={{height:0}} animate={{height:(d.recorded?Math.max(4,d.completedMeals/Math.max(1,...recentDays.map(x=>x.completedMeals))*100):0)+"%"}} transition={{duration:reduced?0:.35}}/></div><b>{d.recorded?d.completedMeals:"—"}</b></button>)}</div></section><section className="ko-types"><div className="ko-title"><h3>Refeições por tipo</h3></div>{(()=>{const groups=[{label:"Principais",value:0,color:"#78a66e"},{label:"Lanches",value:0,color:"#efad86"},{label:"Café da manhã",value:0,color:"#e8bc5e"},{label:"Outras",value:0,color:"#aa9dc9"}];for(const day of recentDays)for(const [id,l] of Object.entries(day.logs)){if(id==="suplementacao"||!l?.done)continue;const n=id==="almoco"||id==="jantar"?0:id==="lanche-manha"||id==="cafe-tarde"||id==="pre-treino"||id==="ceia"?1:id==="cafe-manha"?2:3;groups[n].value++}const total=groups.reduce((a,g)=>a+g.value,0);let at=0;const gradient=groups.map(g=>{const start=at;at+=total?g.value/total*100:0;return g.color+" "+start+"% "+at+"%"}).join(",");return <div className="ko-type-content"><div className="ko-donut" style={{background:total?`conic-gradient(${gradient})`:"var(--fp-soft)"}}><div><b>{total}</b><small>registros</small></div></div><div className="ko-type-legend">{groups.map(g=><div key={g.label}><i style={{background:g.color}}/><span>{g.label}</span><b>{g.value}</b></div>)}</div></div>})()}</section><section className="ko-bottom-pantry"><div className="ko-title"><h3>Minha despensa</h3><span>{stockConfirmed?stock.length+" itens":"Estoque a confirmar"}</span></div><button className="ko-pantry-photo" onClick={()=>setTab("estoque")} aria-label="Abrir despensa"><span>Imagem ilustrativa</span></button><button className="ko-bottom-action" onClick={()=>setTab("estoque")}><Package size={16}/> Abrir despensa <ChevronRight size={16}/></button></section><section className="ko-shopping"><div className="ko-title"><h3>Lista de compras</h3><span>{pendingShopping}</span></div>{shopping.filter(i=>!i.done).slice(0,4).map(i=><div key={i.id}><span className="ko-shopping-box"/><span>{i.name}</span><small>{i.qty} {i.unit}</small></div>)}{!pendingShopping&&<p>Sem itens pendentes.</p>}<button className="ko-bottom-action" onClick={()=>setTab("compras")}><ShoppingCart size={16}/> Abrir lista <ChevronRight size={16}/></button></section><section className="ko-assistant-overview"><Soup size={29}/><h3>Assistente</h3><p>Organize as refeições com os ingredientes cadastrados na despensa.</p><button onClick={()=>{setAssistantOpen(true);openDay()}}>Planejar refeições <ChevronRight size={17}/></button></section></div>}
      {/* ─── HOJE ───────────────────────────────────────────────────────────── */}
      {tab === "hoje" && (
        <>
          <div className="fp-toolbar">
            <div className="fp-toolbar-day"><button className="ko-back" onClick={()=>setTab("geral")} aria-label="Voltar à visão geral"><ChevronLeft size={20}/></button><h3>{detailDate===today?"Hoje, ":""}{new Date(detailDate+"T12:00:00").toLocaleDateString("pt-BR",{day:"numeric",month:"long"})}</h3><button aria-label="Dia anterior da alimentação" onClick={()=>setDetailDate(shiftHealthDate(detailDate,-1))}><ChevronLeft size={17}/></button><button disabled={detailDate>=today} aria-label="Próximo dia da alimentação" onClick={()=>setDetailDate(shiftHealthDate(detailDate,1))}><ChevronRight size={17}/></button><input type="date" aria-label="Dia da alimentação" value={detailDate} max={today} onChange={e=>e.target.value&&e.target.value<=today&&setDetailDate(e.target.value)}/></div>
            <div className="fp-toolbar-right">
              <button className="fp-mode" onClick={()=>setTab("compras")}><ShoppingCart size={15}/> Lista de compras</button>
              <button type="button" className="fp-mode" disabled={detailDate!==today} aria-pressed={isTrainingDay} onClick={()=>{setIsTrainingDay(v=>!v);localStorage.setItem(`alimentacao-training-${today}`,String(!isTrainingDay));playHealthFeedback("select")}}><Dumbbell size={15}/> {isTrainingDay?"Dia de treino ativo":"Dia de treino"}</button>
            </div>
          </div>
          {detailDate!==today?<section className="ko-past"><h3>Diário de {new Date(detailDate+"T12:00:00").toLocaleDateString("pt-BR")}</h3>{Object.entries(readMealDay(detailDate,localStorage,PLANS).logs).filter(([,log])=>log?.done).map(([id,log])=><div key={id}><div className="fp-thumb"><MealArt id={id}/></div><span><b>{MEAL_PLAN.find(m=>m.id===id)?.name??"Refeição livre"}</b><small>{log.usedPlan?"Registro do plano":log.customDescription??"Registro informado"}</small></span><small>{log.doneAt?new Date(log.doneAt).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"—"}</small></div>)}{!readMealDay(detailDate,localStorage,PLANS).recordedMeals&&<p>Nenhum registro neste dia.</p>}<button onClick={()=>setDetailDate(today)}>Voltar para hoje</button></section>:<>{featuredMeal&&<div className="fp-workspace kitchen-day"><div className="kitchen-main">
            <section className="fp-agenda" aria-label="Horários das refeições">
              <div className="fp-agenda-head"><h3>Horários</h3><span><Clock size={15}/></span></div>
              <div className="fp-agenda-line">{orderedMeals.map(meal=>{const done=!!mealLogs[meal.id]?.done;return <button key={meal.id} className={`fp-slot ${currentId===meal.id?"active":""}`} aria-pressed={currentId===meal.id} aria-label={meal.name+" — "+(planDrafts[meal.id]?.time??meal.time)} onClick={()=>chooseMeal(meal.id)}>
                <span className={`fp-slot-marker ${done?"done":""}`}>{done?<Check size={13}/>:<span className="h-1 w-1 rounded-full bg-current"/>}</span><div className="fp-slot-main"><div><small>{planDrafts[meal.id]?.time??meal.time}</small><strong>{meal.name}</strong></div><div className="fp-thumb"><MealArt id={meal.id}/></div></div>
              </button>})}</div>
              <p className="fp-agenda-help"><Clock size={13} className="shrink-0"/> Horários flexíveis, editáveis no planejamento.</p>
            </section>
            <section className="fp-editor" aria-label="Refeição selecionada">
              <div className="fp-photo">
                <AnimatePresence mode="wait" initial={false}><motion.div className="fp-photo-stage" key={currentId} initial={{opacity:0,x:-10,scale:1.03}} animate={{opacity:1,x:0,scale:1}} exit={{opacity:0,x:10,scale:.98}} transition={{duration:reduced?0:.26,ease:[.2,.75,.3,1]}}><MealArt id={currentId} feature/></motion.div></AnimatePresence>
                <small className="fr-photo-label">Imagem ilustrativa</small>
              </div>
              <div className="fp-sheet">
                <div className="fr-meal-heading"><div><h3>{featuredMeal.name}</h3><span>{planDrafts[currentId]?.time??featuredMeal.time}</span></div><button onClick={()=>{setAssistantOpen(true);playHealthFeedback("open")}} className="fr-change"><RotateCcw size={17}/> Trocar refeição</button></div>
                <div className="fp-sheet-top fr-plan-label"><h4>{currentDone&&!selectedLog?.usedPlan?"Registro informado":"Ingredientes do plano salvo"}</h4><span>{currentDone?"Registrado":featuredMeal.optional?"Opcional":"Planejado"}</span></div>
                {currentDone&&!selectedLog?.usedPlan?<p className="text-sm text-text-secondary">{selectedLog?.customDescription??"Registro personalizado"}</p>:<div className="fp-ingredients fr-ingredients">{featuredMeal.items.map(item=><div key={item.name}><IngredientPhoto name={item.name}/><span><b>{item.name}</b><small>{item.qty}</small></span><i aria-label="Ingrediente previsto no plano"><Check size={15}/></i></div>)}</div>}
                <motion.button whileTap={reduced?undefined:{scale:.96}} className={`fr-register ${currentDone?"done":""}`} onClick={()=>markDone(currentId)} aria-label={currentDone?"Desfazer "+featuredMeal.name:"Registrar "+featuredMeal.name}><Check size={20}/>{currentDone?"Desfazer registro":"Registrar refeição"}</motion.button>
                {currentId==="suplementacao"&&<p className="text-[10px] text-text-muted">Registro do plano existente, não uma recomendação de suplementação.</p>}
                <details className="fr-edit-details"><summary><Pencil size={14}/> Editar horário e preparação</summary><div className="fp-edit-draft">
                  <label>Horário planejado<input type="time" aria-label="Horário planejado da refeição" value={editorDraft.time} onChange={e=>setEditorDraft(p=>({...p,time:e.target.value}))}/></label>
                  <label>Preparação / anotação<textarea aria-label="Anotação do planejamento" placeholder="Ideia de preparo, ingredientes, substituições..." value={editorDraft.note} maxLength={600} onChange={e=>setEditorDraft(p=>({...p,note:e.target.value}))}/></label>
                </div>
                <div className="fp-draft-actions">
                  <button type="button" disabled={!editedTime||!validFoodTime(editorDraft.time)} className="fp-save-plan" onClick={()=>commitPlan(currentId,{time:editorDraft.time,note:editorDraft.note})}><Save size={14}/> Salvar planejamento</button>
                  </div></details><button type="button" className="fr-other" onClick={()=>openDifferent(currentId)}><Pencil size={14}/> Comi diferente</button>
                {planNotice&&<p className="fp-note" role="status"><Check size={13}/>{planNotice}</p>}
                {mealSaveError&&<p role="alert" className="text-danger text-xs">{mealSaveError}</p>}
                <AnimatePresence>{differentMode===currentId&&<motion.div className="fp-record-other" initial={{height:0,opacity:0}} animate={{height:"auto",opacity:1}} exit={{height:0,opacity:0}}>
                  <label htmlFor="fp-different-log">O que você comeu?</label><textarea id="fp-different-log" aria-label="Descrição da refeição" autoFocus rows={2} value={currentForm.description} placeholder="Descreva a refeição real" onChange={e=>setDifferentForms(p=>({...p,[currentId]:{...currentForm,description:e.target.value}}))}/>
                  {selectedLog?.customMacros&&<small className="text-text-muted">Os dados nutricionais anteriores serão preservados.</small>}
                  <details className="text-xs"><summary>Dados nutricionais informados pelo profissional (opcional)</summary><div className="grid grid-cols-2 gap-2 mt-2">{[{key:"kcal",label:"Energia (kcal)"},{key:"p",label:"Proteína (g)"},{key:"c",label:"Carboidratos (g)"},{key:"g",label:"Gordura (g)"}].map(({key,label})=><label key={key}>{label}<input min={0} type="number" step="any" value={(currentForm as Record<string,string>)[key]} onChange={e=>setDifferentForms(p=>({...p,[currentId]:{...currentForm,[key]:e.target.value}}))} className="mt-1 w-full rounded-lg bg-surface px-2 py-2"/></label>)}</div></details>
                  <div className="flex items-center gap-2"><button className="fp-save-plan flex-1 disabled:opacity-40" disabled={!currentForm.description.trim()} onClick={()=>saveDifferent(currentId)}>Salvar registro</button><button className="fp-other-button" aria-label="Cancelar refeição personalizada" onClick={()=>{setDifferentMode(null);playHealthFeedback("close")}}><X size={15}/></button></div>
                </motion.div>}</AnimatePresence>
              </div>
            </section>
            </div><aside className="kitchen-pantry"><h3>Minha despensa</h3><p>Veja o que você tem e organize suas próximas refeições.</p><button className="ko-pantry-photo" onClick={()=>setTab("estoque")} aria-label="Abrir minha despensa"><span>Imagem ilustrativa</span></button><div className="fr-pantry-card"><Soup size={32}/><div><h4>Use o que já tem em casa.</h4><p>{stockConfirmed?`${stock.length} itens cadastrados na despensa.`:"Confira o estoque antes de organizar as refeições."}</p></div><button className="fr-pantry-primary" onClick={()=>{setAssistantOpen(v=>!v);playHealthFeedback("open")}}><Soup size={19}/> {assistantOpen?"Ocultar assistente":"Organizar refeições"}</button><button className="fr-pantry-open" onClick={()=>setTab("estoque")}><Package size={15}/> Abrir despensa <ChevronRight size={15}/></button></div>{assistantOpen&&<FoodAssistantPanel context={{date:today,mealId:currentId,plan:orderedMeals,drafts:planDrafts,logs:mealLogs,stock,shopping,stockConfirmed}} onUse={useAssistantDraft} onUseDay={useAssistantDay} onStock={()=>{setTab("estoque");playHealthFeedback("select")}} onHistory={()=>{setTab("historico");playHealthFeedback("select")}}/>}</aside>
          </div>}
          <section className="fp-free-dock">
            <div><h3>Outra refeição</h3><p>Registre algo fora do seu plano, se quiser.</p></div>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();addFreeMeal()}}><input aria-label="Outra refeição" placeholder="Ex.: café com leite" value={freeMeal} onChange={e=>setFreeMeal(e.target.value)} className="min-w-[140px] flex-1 rounded-xl bg-surface-2 p-3 text-sm outline-none"/><button disabled={!freeMeal.trim()} className="ns-action ns-action-primary disabled:opacity-40"><Plus size={15}/> Registrar</button></form>
            <div className="n6-logs grid gap-2 md:grid-cols-2">{Object.entries(mealLogs).filter(([id,l])=>!MEAL_PLAN.some(m=>m.id===id)&&l.done).map(([id,log])=><div key={id} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3"><Coffee size={17}/><p className="flex-1 text-sm break-words">{log.customDescription??"Refeição"}</p><button aria-label="Desfazer refeição livre" className="grid h-9 w-9 place-items-center rounded-lg" onClick={()=>resetMeal(id)}><X size={15}/></button></div>)}</div>
          </section></>}
        </>
      )}
      {tab==="historico"&&<>
        <MealHistory today={today} revision={historyRevision} period={period} setPeriod={setPeriod}/>
        <div className="flex justify-end"><button onClick={exportNutritionData} className="fp-other-button"><Download size={14}/> Exportar registros</button></div>
      </>}

      {/* ─── ESTOQUE ────────────────────────────────────────────────────────── */}
      {tab === "estoque" && (
        <>
          {!stockConfirmed&&<div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 px-3 py-3 text-xs text-text-secondary"><Package size={16}/><span className="flex-1 min-w-[140px]">Confira o estoque cadastrado antes de usar sugestões de ingredientes.</span><button className="fp-save-plan" onClick={()=>{localStorage.setItem("alimentacao-stock",JSON.stringify(stock));localStorage.setItem("health-food-stock-confirmed-v1","true");setStockConfirmed(true);playHealthFeedback("success")}}>Confirmar estoque</button></div>}
          {stockConfirmed && alertCount > 0 && (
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

    </div>
  );
}
