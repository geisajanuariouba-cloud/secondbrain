import type { MealLogEntry, PlannedMeal, StockItem, FoodShoppingItem } from "./nutrition";
import type { HealthStorage } from "./health-water";

export type FoodPlanDraft={time?:string;note?:string};
export type FoodPlanDrafts=Record<string,FoodPlanDraft>;
type ReadStore=Pick<HealthStorage,"getItem"|"key"|"length">;
export type FoodIdea={title:string;ingredients:string[];missing:string[];note:string};
export type FoodDayDraftRow={id:string;name:string;time:string;note:string;selected:boolean;logged:boolean};
export type FoodAssistantAnswer={kind:"schedule"|"stock"|"ideas"|"history"|"general"|"boundary"|"day";title:string;body:string;ideas?:FoodIdea[];details?:string[];suggestedTime?:string;dayDraft?:FoodDayDraftRow[]};
export const FOOD_PLAN_PREFIX="health-food-plan-";
export function validFoodTime(time:unknown):time is string { return typeof time==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(time) }
export function readFoodDrafts(date:string,storage:Pick<HealthStorage,"getItem">):FoodPlanDrafts{
  try{
    const raw=storage.getItem(FOOD_PLAN_PREFIX+date);const object=raw?JSON.parse(raw):{};
    if(!object||typeof object!=="object"||Array.isArray(object))return {};
    return Object.fromEntries(Object.entries(object).filter(([key,v])=>key.length<90&&v&&typeof v==="object"&&!Array.isArray(v)).map(([key,v])=>{
      const d=v as FoodPlanDraft;return [key,{...(validFoodTime(d.time)?{time:d.time}:{}),...(typeof d.note==="string"?{note:d.note.slice(0,600)}:{})}];
    }));
  }catch{return {}}
}
export function saveFoodDrafts(date:string,drafts:FoodPlanDrafts,storage:Pick<HealthStorage,"setItem">):boolean{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
  try{storage.setItem(FOOD_PLAN_PREFIX+date,JSON.stringify(drafts));return true}catch{return false}
}
const normal=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR");
const aliases:Record<string,string[]>={ovo:["ovo"],pao:["pao","torrada"],queijo:["queijo"],frango:["frango"],arroz:["arroz"],feijao:["feijao"],carne:["carne","musculo","bife"],batata:["batata"],cenoura:["cenoura"],couve:["couve"],alface:["alface"],tomate:["tomate"],banana:["banana"],maca:["maca"],morango:["morango"],iogurte:["iogurte"],aveia:["aveia"],milho:["milho"],abobora:["abobora"],inhame:["inhame"],manga:["manga"],mel:["mel"],uva:["uva"],leite:["leite"],cafe:["cafe"],pepino:["pepino"],macarrao:["macarrao"],laranja:["laranja"]};
type Recipe={title:string;groups:string[];type:"warm"|"snack"|"any";note:string};
const recipes:Recipe[]=[
 {title:"Ovos mexidos com queijo e pão",groups:["ovo","queijo","pao"],type:"snack",note:"Prepare os ovos do seu jeito; pão e queijo acompanham."},
 {title:"Sanduíche de frango e alface",groups:["frango","pao","alface"],type:"snack",note:"Use frango já preparado, alface lavada e o pão que você tem."},
 {title:"Iogurte com frutas",groups:["iogurte","banana","morango"],type:"snack",note:"Misture as frutas disponíveis; escolha livremente como servir."},
 {title:"Fruta com iogurte e aveia",groups:["iogurte","maca","aveia"],type:"snack",note:"Combine os ingredientes se estiverem à mão."},
 {title:"Café com leite e acompanhamento",groups:["cafe","leite","pao"],type:"snack",note:"Use o preparo habitual e escolha o acompanhamento de que estiver com vontade."},
 {title:"Frango, arroz e legumes",groups:["frango","arroz","cenoura"],type:"warm",note:"Aproveite o arroz e o frango já preparados com o legume disponível."},
 {title:"Arroz, feijão e carne com alface",groups:["arroz","feijao","carne","alface"],type:"warm",note:"Monte o prato com os componentes disponíveis; não há quantidades prescritas."},
 {title:"Frango com batata e cenoura",groups:["frango","batata","cenoura"],type:"warm",note:"Prepare os legumes da maneira que preferir e acompanhe o frango."},
 {title:"Carne com purê e abóbora",groups:["carne","batata","abobora"],type:"warm",note:"Varie a forma de preparo dos ingredientes que já aparecem no seu plano."},
 {title:"Omelete com cenoura e queijo",groups:["ovo","cenoura","queijo"],type:"any",note:"Uma combinação alternativa com ingredientes que você já usa."},
 {title:"Arroz e feijão com legumes",groups:["arroz","feijao","cenoura"],type:"warm",note:"Organize o preparo com os ingredientes disponíveis; outros acompanhamentos são livres."},
 {title:"Salada de banana, maçã e uva",groups:["banana","maca","uva"],type:"snack",note:"Use as frutas que estiverem disponíveis e sirva como preferir."},
 {title:"Sanduíche de queijo e tomate",groups:["pao","queijo","tomate"],type:"snack",note:"Escolha o pão e os temperos que você já tem."},
 {title:"Frango com macarrão e legumes",groups:["frango","macarrao","cenoura"],type:"warm",note:"Aproveite ingredientes do planejamento e ajuste conforme sua preferência."},
];
const restricted=(s:string)=>/emagrec|perder peso|perca peso|engord|massa magra|deficit|caloria|kcal|macro[s ]|jejum|pular refei|sem comer|compensar|vomit|anorex|bulimi|peso ideal|imc|gordura corporal|termogen|cafeina|melatonina|ferro quelato|bcaa|glutamina|suplement|dose|medic|remedio|tratar|cura|diagnostic|alerg|diabet|doenca|gravidez|gestante|disturbio/.test(s);
function groupMatches(name:string,group:string){return aliases[group]?.some(alias=>normal(name).includes(alias))??false}
function label(name:string){return name.length>50?name.slice(0,47)+"…":name}
export function foodIdeas(options:{mealId?:string;stock:StockItem[];stockConfirmed:boolean;plan:PlannedMeal[];rotation?:number;query?:string}):FoodIdea[]{
 const {mealId,stock,stockConfirmed,plan,rotation=0,query=""}=options;
 if(mealId==="suplementacao") return [];
 const chosen=plan.find(x=>x.id===mealId);
 const source=chosen?.items.map(i=>i.name)??plan.filter(x=>x.id!=="suplementacao").flatMap(x=>x.items.map(i=>i.name));
 const names=stockConfirmed?stock.filter(i=>Number.isFinite(i.current)&&i.current>0).map(i=>i.name):source;
 const kind=mealId==="almoco"||mealId==="jantar"?"warm":mealId?"snack":"any";
 const q=normal(query);
 const requested=Object.keys(aliases).filter(group=>aliases[group].some(a=>q.includes(a)));
 const candidates=recipes.filter(r=>kind==="any"||r.type===kind||r.type==="any").map(r=>{
   const ingredients:string[]=[];const missing:string[]=[];
   for(const g of r.groups){const found=names.find(n=>groupMatches(n,g));if(found)ingredients.push(label(found));else missing.push(aliases[g]?.[0]??g)}
   return {...r,ingredients,missing,score:ingredients.length*4-missing.length+requested.filter(g=>r.groups.includes(g)).length*8,
    note:stockConfirmed?r.note:"Ideia a conferir com os ingredientes realmente disponíveis."};
 }).filter(r=>r.ingredients.length>=2).sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title));
 if(!candidates.length)return [];
 // Rotate among plausible candidates, but never present unknown items as confirmed in stock.
 const pool=candidates.slice(0,Math.min(6,candidates.length));
 const start=((rotation%pool.length)+pool.length)%pool.length;
 const ordered=[...pool.slice(start),...pool.slice(0,start)];
 return ordered.slice(0,3).map(({title,ingredients,missing,note})=>({title,ingredients,missing,note}));
}
export type FoodAssistantContext={date:string;mealId?:string;plan:PlannedMeal[];drafts:FoodPlanDrafts;logs:Record<string,MealLogEntry>;stock:StockItem[];shopping:FoodShoppingItem[];stockConfirmed:boolean;history:{days:number;meals:number;variety:number};rotation?:number};
export function answerFoodAssistant(query:string,c:FoodAssistantContext):FoodAssistantAnswer{
 const q=normal(query).trim();
 if(restricted(q))return {kind:"boundary",title:"Organização, não prescrição",body:"Posso ajudar a organizar os horários, suas anotações e ingredientes. Recomendações sobre perda de peso, restrição, quantidades, suplementos ou condições de saúde precisam ser avaliadas por nutricionista ou profissional de saúde."};
 if(/organizar.*refei[cç][oõ]es.*dia|refeicoes do dia|dia inteiro|plano.*dia|rascunho.*dia|cardapio|dieta/.test(q)){
   const used=new Set<string>();
   const dayDraft=c.plan.filter(m=>m.id!=="suplementacao").map((m,i)=>{
     const logged=c.logs[m.id]?.done===true;
     const candidates=foodIdeas({mealId:m.id,stock:c.stock,stockConfirmed:c.stockConfirmed,plan:c.plan,rotation:(c.rotation??0)+i});
     const idea=candidates.find(a=>!used.has(a.title))??candidates[0];
     if(idea)used.add(idea.title);
     const base=m.items.map(x=>x.name).filter(n=>!restricted(normal(n))).slice(0,5).join(", ");
     const note=c.drafts[m.id]?.note|| (idea?idea.title+" — "+idea.ingredients.join(", ")+(idea.missing.length?"; conferir "+idea.missing.join(", "):""):base?"Consultar plano salvo: "+base+"; conferir disponibilidade":"Rever ingredientes disponíveis");
     return {id:m.id,name:m.name,time:c.drafts[m.id]?.time??m.time,note:logged?c.drafts[m.id]?.note??"Registro já feito":note,selected:!logged,logged};
   });
   return {kind:"day",title:"Rascunho das refeições do dia",body:c.stockConfirmed?"Horários já cadastrados e ideias com o estoque disponível. Edite ou desmarque qualquer item. O rascunho não registra consumo nem substitui o plano do nutricionista.":"Horários do seu plano e ideias com os ingredientes conhecidos. Confira o estoque antes de preparar. É um rascunho flexível, não uma prescrição.",dayDraft};
 }

 if(/estoque|compr|dispensa|despensa|faltando|inventario/.test(q)){
   const low=c.stock.filter(s=>Number.isFinite(s.current)&&Number.isFinite(s.alertAt)&&s.current<=s.alertAt);
   const pending=c.shopping.filter(i=>!i.done);
   if(!c.stockConfirmed)return {kind:"stock",title:"Confirme o estoque primeiro",body:"Os itens padrão são do plano salvo, não uma confirmação da despensa. Registre o que tem disponível na aba Estoque para eu filtrar as ideias.",details:pending.slice(0,4).map(i=>i.name+" · "+i.qty+" "+i.unit)};
   return {kind:"stock",title:low.length===0?"Estoque sem alertas cadastrados":`${low.length} itens no limite cadastrado`,body:`${pending.length} itens pendentes na sua lista de compras. Revise antes de comprar; nada será adicionado automaticamente.`,details:low.slice(0,5).map(i=>i.name+" · "+i.current+" "+i.unit)};
 }
 if(/horario|organizar.*dia|agenda|planejar.*dia|acordei|reorganiz|atrasad/.test(q)){
   const items=c.plan.filter(m=>m.id!=="suplementacao").map(m=>({name:m.name,time:c.drafts[m.id]?.time??m.time,id:m.id})).filter(v=>validFoodTime(v.time)).sort((a,b)=>a.time.localeCompare(b.time));
   const time=q.match(/\b([01]?\d|2[0-3])[:h]([0-5]\d)\b/);const candidate=time?time[1].padStart(2,"0")+":"+time[2]:undefined;
   const chosen=items.find(i=>i.id===c.mealId);
   if(candidate&&chosen){
     const overlap=items.find(i=>i.id!==chosen.id&&i.time===candidate);
     return {kind:"schedule",title:"Ajuste de horário",body:overlap?`Já existe ${overlap.name} às ${candidate}. Você pode revisar os horários manualmente para evitar a sobreposição.`:`Você pode anotar ${candidate} como horário planejado de ${chosen.name}. Isso não registra a refeição nem muda sua rotina automaticamente.`,details:items.map(i=>i.time+" · "+i.name),...(!overlap?{suggestedTime:candidate}:{})};
   }
   return {kind:"schedule",title:"Horários do seu plano",body:"Estes são os horários salvos para hoje nesta seção. Ajuste-os conforme seu dia, sem transformar a organização em obrigação. Se a Rotina foi alterada, confirme os horários aqui.",details:items.map(i=>i.time+" · "+i.name)};
 }
 if(/histor|ultim|variedade.*comi|registros|costumo/.test(q)){
   return {kind:"history",title:"Seus registros dos últimos 30 dias",body:c.history.days?`${c.history.days} dias com registros, ${c.history.meals} refeições anotadas e ${c.history.variety} tipos de refeição identificados no diário. Isso mostra o que foi registrado, não avalia sua alimentação.`:"Ainda não há registros suficientes para mostrar uma tendência. Você pode registrar o que comeu sem anotar quantidades ou calorias."};
 }
 if(c.mealId==="suplementacao")return {kind:"boundary",title:"Registros de suplementação",body:"Mantenho apenas o seu plano existente. Não sugiro suplementos, doses ou horários de medicação; revise essas escolhas com seu profissional."};
 const ideas=foodIdeas({mealId:c.mealId,stock:c.stock,stockConfirmed:c.stockConfirmed,plan:c.plan,rotation:c.rotation,query});
 if(ideas.length)return {kind:"ideas",title:"Ideias para variar a refeição",body:c.stockConfirmed?"A partir dos ingredientes registrados disponíveis. Confira os itens indicados antes de preparar; são ideias, não um cardápio obrigatório.":"Baseei as ideias nos ingredientes do plano. Seu estoque ainda não foi confirmado; confira o que realmente tem.",ideas};
 return {kind:"general",title:"Vamos descobrir o que você tem",body:"Ainda não encontrei uma combinação com ingredientes suficientes. Abra Estoque para registrar alimentos ou diga o que está disponível. Você também pode anotar livremente uma refeição no diário."};
}
export function summarizeFoodHistory(dates:string[],storage:ReadStore):{days:number;meals:number;variety:number}{
 let days=0,meals=0;const types=new Set<string>();
 for(const date of dates){try{
   const raw=storage.getItem("alimentacao-log-"+date);if(!raw)continue;
   const obj=JSON.parse(raw);if(!obj||typeof obj!=="object"||Array.isArray(obj))continue;
   days++;
   for(const [id,entry] of Object.entries(obj)){const log=entry as MealLogEntry;if(!log?.done||id==="suplementacao")continue;meals++;
     types.add(log.usedPlan?id:normal(log.customDescription?.trim()||id).slice(0,90));
   }
 }catch{/* no inference from malformed data */}}
 return {days,meals,variety:types.size}
}
