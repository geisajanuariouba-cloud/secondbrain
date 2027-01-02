"use client";
import {useState,useEffect} from "react";
import {AnimatePresence,motion} from "framer-motion";
import {Sparkles,ArrowUpRight,Send,CalendarDays,Package,Utensils,History,Check,RotateCcw} from "lucide-react";
import {useHealthData} from "@/lib/health-example";
import {useHealthReducedMotion} from "@/lib/use-health-motion";
import {playHealthFeedback} from "@/lib/health-feedback";
import {answerFoodAssistant,summarizeFoodHistory,type FoodAssistantContext,type FoodAssistantAnswer,type FoodDayDraftRow,validFoodTime} from "@/lib/health-food-assistant";
import {healthDates} from "@/lib/health-water";
type Props={context:Omit<FoodAssistantContext,"history"|"rotation">;onUse:(draft:{note?:string;time?:string})=>boolean;onUseDay:(rows:FoodDayDraftRow[])=>boolean;onStock:()=>void;onHistory:()=>void};
const prompts=[{label:"Dia inteiro",query:"Organizar refeições do dia",Icon:CalendarDays},{label:"Variar",query:"Quero variar essa refeição com o que tenho",Icon:Utensils},{label:"Horários",query:"Organizar os horários do dia",Icon:CalendarDays},{label:"Estoque",query:"Como está meu estoque e compras?",Icon:Package},{label:"Registros",query:"O que aparece no histórico dos últimos 30 dias?",Icon:History}];
export default function FoodAssistantPanel({context,onUse,onUseDay,onStock,onHistory}:Props){
 const {storage,example}=useHealthData(),reduced=useHealthReducedMotion();
 const [text,setText]=useState(""),[response,setResponse]=useState<FoodAssistantAnswer|null>(null),[question,setQuestion]=useState(""),[rotation,setRotation]=useState(0),[saved,setSaved]=useState(""),[answerMealId,setAnswerMealId]=useState("");
 const [dayRows,setDayRows]=useState<FoodDayDraftRow[]>([]),[confirmDay,setConfirmDay]=useState(false);
 const [oldMessages,setOldMessages]=useState<{role:string;content:string;time?:string}[]>([]);
 useEffect(()=>{try{const raw=storage.getItem("consultas-Nutricionista");const items=raw?JSON.parse(raw):[];if(Array.isArray(items))setOldMessages(items.filter((v)=>v&&typeof v.content==="string"&&typeof v.role==="string").map(v=>({role:v.role,content:v.content,time:typeof v.time==="string"?v.time:undefined})));}catch{/* no change */}},[storage]);
 const current=context.plan.find(m=>m.id===context.mealId);
 function ask(q:string,rotate=false){
   if(!q.trim())return;
   const next=rotate?rotation+1:0;setRotation(next);
   const history=summarizeFoodHistory(healthDates("month",context.date),storage);
   const answer=answerFoodAssistant(q,{...context,history,rotation:next});setQuestion(q.trim());setResponse(answer);setDayRows(answer.dayDraft??[]);setConfirmDay(false);setAnswerMealId(context.mealId??"");setText("");setSaved("");playHealthFeedback("open");
 }
 function apply(note?:string,time?:string){
  if(!context.mealId||answerMealId!==context.mealId){setSaved("Selecione a refeição da resposta ou gere uma nova ideia.");return}
  if(onUse({note,time})){setSaved("Planejamento atualizado. Nenhum consumo foi registrado.");playHealthFeedback("success")}else setSaved("Não foi possível salvar o planejamento.");
 }
 const stale=!!response&&response.kind!=="day"&&answerMealId!==(context.mealId??"");
 const applyDay=()=>{const selected=dayRows.filter(r=>r.selected&&!r.logged&&validFoodTime(r.time));if(!selected.length)return; if(onUseDay(selected)){setSaved("Rascunho do dia salvo. Nenhuma refeição foi registrada.");setConfirmDay(false);playHealthFeedback("success")}else setSaved("Não foi possível salvar o rascunho.")};
 return <aside className="food-ai" aria-label="Assistente de alimentação">
  <div className="food-ai-heading"><div className="food-ai-orb"><Sparkles size={22}/><motion.i animate={reduced?undefined:{rotate:360}} transition={{duration:12,repeat:Infinity,ease:"linear"}}/></div><div><h3>Assistente de alimentação</h3><p>Organização local · {example?"dados de exemplo":"seus registros"}</p></div></div>
  <div className="food-ai-context"><span className="food-ai-dot"/> {current?.name??"Seu plano"} · {context.stockConfirmed?"Estoque cadastrado":"Estoque a confirmar"}</div>
  <div className="food-ai-prompts">{prompts.map(({label,query,Icon})=><motion.button whileTap={reduced?undefined:{scale:.95}} key={label} onClick={()=>ask(query)}><Icon size={15}/>{label}<ArrowUpRight size={12}/></motion.button>)}</div>
  <div className="food-ai-response">
   <AnimatePresence mode="wait" initial={false}>{response?<motion.div key={question+rotation+answerMealId} initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-4}} transition={{duration:reduced?0:.2}} className="food-ai-answer">
    <div className="food-ai-answer-top"><p>{question}</p><button aria-label="Recomeçar assistente" onClick={()=>{playHealthFeedback("close");setResponse(null);setQuestion("");setSaved("")}}><RotateCcw size={14}/></button></div>
    <h4>{response.title}</h4><p>{response.body}</p>
    {response.details&&response.details.length>0&&<ul className="food-ai-facts">{response.details.map((d,i)=><li key={i}>{d}</li>)}</ul>}
    {response.ideas&&<div className="food-ai-ideas">{response.ideas.map(idea=><div key={idea.title} className="food-ai-idea"><b>{idea.title}</b><p>{idea.ingredients.join(" · ")}</p>{idea.missing.length>0&&<small>Confira: {idea.missing.join(", ")}</small>}<button disabled={stale} onClick={()=>apply(idea.title+" — "+idea.ingredients.join(", ")+(idea.missing.length?"; conferir "+idea.missing.join(", "):""))}><PlusInline/> Usar como anotação</button></div>)}
    <button className="food-ai-more" onClick={()=>ask(question,true)}><RotateCcw size={13}/> Outras ideias</button></div>}
    {response.kind==="day"&&dayRows.length>0&&<div className="food-ai-day"><div className="food-ai-dayrows">{dayRows.map((row,i)=><div key={row.id} className="food-ai-dayrow"><div><label><input type="checkbox" checked={row.selected&&!row.logged} disabled={row.logged} onChange={e=>{setDayRows(prev=>prev.map((r,j)=>i===j?{...r,selected:e.target.checked}:r));setConfirmDay(false)}}/> {row.name}</label><input type="time" aria-label={"Horário — "+row.name} disabled={row.logged} value={row.time} onChange={e=>{setDayRows(prev=>prev.map((r,j)=>i===j?{...r,time:e.target.value}:r));setConfirmDay(false)}}/></div>{row.logged?<small>Já registrada · manter</small>:<textarea aria-label={"Ideia — "+row.name} maxLength={600} value={row.note} onChange={e=>{setDayRows(prev=>prev.map((r,j)=>i===j?{...r,note:e.target.value}:r));setConfirmDay(false)}} rows={2}/>}</div>)}</div>{confirmDay?<div className="food-ai-confirm"><p>Atualizar horários e anotações das refeições selecionadas? Seu histórico e registros permanecem intactos.</p><button className="food-ai-primary" onClick={applyDay}>Confirmar rascunho <Check size={14}/></button><button className="food-ai-more" onClick={()=>setConfirmDay(false)}>Revisar</button></div>:<button className="food-ai-primary" disabled={!dayRows.some(r=>r.selected&&!r.logged)||dayRows.some(r=>r.selected&&!validFoodTime(r.time))} onClick={()=>{setConfirmDay(true);playHealthFeedback("open")}}>Aplicar rascunho selecionado <ArrowUpRight size={14}/></button>}</div>}
    {response.suggestedTime&&<button disabled={stale} className="food-ai-primary" onClick={()=>apply(undefined,response.suggestedTime)}>Anotar {response.suggestedTime} <ArrowUpRight size={15}/></button>}
    {response.kind==="stock"&&<button className="food-ai-primary" onClick={onStock}>Abrir estoque <ArrowUpRight size={15}/></button>}
    {response.kind==="history"&&<button className="food-ai-primary" onClick={onHistory}>Abrir tendências <ArrowUpRight size={15}/></button>}
    {stale&&<p className="food-ai-stale">A refeição selecionada mudou. Gere uma nova resposta antes de aplicar.</p>}
    {saved&&<p role="status" className="food-ai-status"><Check size={14}/>{saved}</p>}
   </motion.div>:<motion.div key="welcome" className="food-ai-welcome" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}><Sparkles size={22}/><p>Escolha uma refeição e me diga o que quer organizar: horários, ingredientes ou ideias para usar o estoque.</p></motion.div>}</AnimatePresence>
  </div>
  <form className="food-ai-input" onSubmit={e=>{e.preventDefault();ask(text)}}><input aria-label="Mensagem para o assistente de alimentação" value={text} onChange={e=>setText(e.target.value)} maxLength={500} placeholder="Ex.: variar o almoço..."/><motion.button whileTap={reduced?undefined:{scale:.9}} disabled={!text.trim()} aria-label="Enviar ao assistente"><Send size={17}/></motion.button></form>
  <p className="food-ai-disclaimer">Sugestões locais, sem envio externo. Nutricionista orienta escolhas individuais de saúde.</p>
  {oldMessages.length>0&&<details className="food-ai-archive"><summary>Conversas anteriores ({oldMessages.length})</summary><div>{oldMessages.map((msg,i)=><article key={i}><b>{msg.role==="user"?"Você":"Assistente anterior"} {msg.time&&<small>{msg.time}</small>}</b><p>{msg.content}</p></article>)}</div><small>Somente leitura · histórico preservado</small></details>}
 </aside>;
}
function PlusInline(){return <span aria-hidden="true">+</span>}
