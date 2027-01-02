import test from "node:test";
import assert from "node:assert/strict";
import {answerFoodAssistant,foodIdeas,readFoodDrafts,saveFoodDrafts,summarizeFoodHistory,validFoodTime} from "../src/lib/health-food-assistant.ts";
class Store{data=new Map();getItem(k){return this.data.get(k)??null}setItem(k,v){this.data.set(k,String(v))}key(i){return [...this.data.keys()][i]??null}get length(){return this.data.size}}
const plan=[{id:"suplementacao",name:"Suplementação",time:"08:00",items:[{name:"Cafeína",qty:"1 dose"}]},{id:"cafe-manha",name:"Café da manhã",time:"09:00",items:[{name:"Pão francês"},{name:"Ovo"},{name:"Queijo"}]},{id:"almoco",name:"Almoço",time:"12:00",items:[{name:"Arroz"},{name:"Feijão"},{name:"Frango"},{name:"Cenoura"}]},{id:"jantar",name:"Jantar",time:"19:00",items:[{name:"Batata"},{name:"Frango"},{name:"Cenoura"}]}];
const stock=["Ovos","Pão francês","Queijo minas","Arroz","Feijão","Frango","Cenoura","Batata"].map((name,i)=>({id:String(i),name,current:i===4?0:3,alertAt:1}));
const ctx={date:"2027-01-03",mealId:"almoco",plan,drafts:{"almoco":{time:"12:30"}},logs:{"cafe-manha":{done:true,usedPlan:true}},stock,shopping:[],stockConfirmed:true,history:{days:3,meals:9,variety:5}};
test("assistant uses actual confirmed available stock, excludes empty items and labels missing",()=>{
 const ideas=foodIdeas({mealId:"almoco",stock,stockConfirmed:true,plan});
 assert.ok(ideas.length>0);for(const i of ideas){assert.ok(i.ingredients.length>=2);assert.ok(!i.ingredients.includes("Feijão"));assert.ok(!i.note.includes("dose"))}
 assert.ok(answerFoodAssistant("Como está o estoque?",ctx).details.some(v=>v.includes("Feijão")));
 assert.match(answerFoodAssistant("Estoque",{...ctx,stockConfirmed:false}).body,/não uma confirmação/);
});
test("medical/restrictive requests do not yield individualized plans or target values",()=>{
 for(const q of ["Quero emagrecer", "Monte déficit de calorias","Posso tomar termogênico?","Qual dose de melatonina?","Posso fazer jejum?","Tenho diabetes o que posso comer?"]){
  const a=answerFoodAssistant(q,ctx);assert.equal(a.kind,"boundary");assert.equal(a.ideas,undefined);assert.equal(a.dayDraft,undefined);
 }
});
test("whole-day draft preserves actual completed entries and schedule; no supplement advice",()=>{
 const a=answerFoodAssistant("Organizar refeições do dia",ctx);
 assert.equal(a.kind,"day");const rows=a.dayDraft;assert.equal(rows.length,3);
 const logged=rows.find(r=>r.id==="cafe-manha");assert.equal(logged.logged,true);assert.equal(logged.selected,false);
 assert.equal(rows.find(r=>r.id==="almoco").time,"12:30");
 assert.ok(rows.every(r=>r.id!=="suplementacao"&&!r.note.includes("Cafeína")));
 assert.ok(rows.every(r=>!r.note.includes("kcal")));
});
test("schedule answers require explicit valid time; collisions do not produce suggested time",()=>{
 let a=answerFoodAssistant("Alterar horário para 19:00",ctx);assert.equal(a.kind,"schedule");assert.equal(a.suggestedTime,undefined);
 a=answerFoodAssistant("Horário 11:45",ctx);assert.equal(a.suggestedTime,"11:45");
 assert.equal(validFoodTime("24:00"),false);assert.equal(validFoodTime("15:30"),true);
});
test("scoped plan writes never alter real log; invalid data filtered; history counts only actual completed records",()=>{
 const real=new Store(),demo=new Store();
 real.setItem("alimentacao-log-2027-01-03",JSON.stringify({a:{done:true,usedPlan:true},b:{done:false},suplementacao:{done:true},free:{done:true,usedPlan:false,customDescription:"Café com leite"}}));
 demo.setItem("alimentacao-log-2027-01-03",JSON.stringify({a:{done:true,usedPlan:true}}));
 const before=real.getItem("alimentacao-log-2027-01-03");
 assert.equal(saveFoodDrafts("2027-01-03",{almoco:{time:"12:30",note:"Rascunho"}},demo),true);
 assert.deepEqual(readFoodDrafts("2027-01-03",real),{});
 assert.equal(readFoodDrafts("2027-01-03",demo).almoco.note,"Rascunho");
 assert.equal(real.getItem("alimentacao-log-2027-01-03"),before);
 assert.deepEqual(summarizeFoodHistory(["2027-01-03","2027-01-04"],real),{days:1,meals:2,variety:2});
 assert.deepEqual(summarizeFoodHistory(["2027-01-03"],demo),{days:1,meals:1,variety:1});
});
