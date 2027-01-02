import test from "node:test";
import assert from "node:assert/strict";
import {readWaterDay, writeWaterDay, addWaterPortion, adjustWaterPortion, storedHealthDates, healthDates} from "../src/lib/health-water.ts";
import {mealDayFromLogs, readMealDay, parseOptionalMacros} from "../src/lib/health-nutrition.ts";
class Store {
  data = new Map();
  get length(){return this.data.size}
  key(i){return [...this.data.keys()][i]??null}
  getItem(key){return this.data.get(key)??null}
  setItem(key,val){this.data.set(key,val)}
  removeItem(key){this.data.delete(key)}
}
const day="2027-01-01";
test("legacy water is read without mutation; new portions preserve exact total and avoid double counting",()=>{
 const store=new Store();store.setItem("agua-"+day,"2");
 let ledger=readWaterDay(day,store);assert.equal(ledger.totalMl,500);assert.equal(ledger.entries.length,1);assert.equal(store.length,1);
 ledger=addWaterPortion(ledger,150);assert.equal(ledger.totalMl,650);assert.equal(writeWaterDay(ledger,store),true);
 assert.equal(store.getItem("agua-"+day),"2");
 assert.equal(readWaterDay(day,store).totalMl,650);
 ledger=addWaterPortion(readWaterDay(day,store),500);writeWaterDay(ledger,store);
 assert.equal(readWaterDay(day,store).totalMl,1150);
 assert.equal(store.getItem("agua-"+day),"4");
});
test("legacy dashboard plus action is imported once and exact remainder is retained",()=>{
 const store=new Store();writeWaterDay(addWaterPortion(readWaterDay(day,store),150),store);
 store.setItem("agua-"+day,"1");
 assert.equal(readWaterDay(day,store).totalMl,400);
 assert.equal(readWaterDay(day,store).totalMl,400);
 writeWaterDay(addWaterPortion(readWaterDay(day,store),500),store);
 assert.equal(readWaterDay(day,store).totalMl,900);
 assert.equal(store.getItem("agua-"+day),"3");
 const added=readWaterDay(day,store).entries.find(e=>e.ml===500);
 writeWaterDay(adjustWaterPortion(readWaterDay(day,store),added.id),store);
 assert.equal(readWaterDay(day,store).totalMl,400);
 assert.equal(store.getItem("agua-"+day),"1");
});
test("recorded zero differs from no data and history only uses valid date-shaped keys",()=>{
 const store=new Store();store.setItem("agua-2026-12-30","0");store.setItem("agua-invalid","3");
 assert.equal(readWaterDay("2026-12-30",store).recorded,true);
 assert.equal(readWaterDay(day,store).recorded,false);
 assert.deepEqual(storedHealthDates(["agua-","health-water-"],store),["2026-12-30"]);
 assert.equal(healthDates("week",day).length,7);
 assert.equal(healthDates("month",day).length,30);
 assert.equal(healthDates("year",day).length,365);
 assert.deepEqual(healthDates("all",day,"2026-12-30"),["2026-12-30","2026-12-31",day]);
});
test("invalid custom quantities cannot fabricate water and malformed ledger falls back to historic glass count",()=>{
 const store=new Store();store.setItem("agua-"+day,"5");store.setItem("health-water-"+day,'{"version":1,"legacyGlasses":5,"entries":[{"id":"bad","ml":-999999,"source":"portion"}]}');
 const ledger=readWaterDay(day,store);assert.equal(ledger.totalMl,1250);
 for(const n of [NaN,0,-1,5.5,6000])assert.strictEqual(addWaterPortion(ledger,n),ledger);
});
test("meal history counts only completed entries, excludes supplement from meal count and never assumes nutrition for custom entries",()=>{
 const plan={food:{p:10,c:20,g:5,kcal:165},skip:{p:100,c:200,g:100,kcal:2000}};
 const logs={food:{done:true,usedPlan:true},skip:{done:false,usedPlan:true},suplementacao:{done:true,usedPlan:true},free:{done:true,usedPlan:false,customDescription:"Café com leite"},custom:{done:true,usedPlan:false,customMacros:{p:4,c:7,g:2,kcal:62}}};
 const stats=mealDayFromLogs(day,logs,plan);
 assert.equal(stats.completedMeals,3);assert.equal(stats.recordedMeals,4);assert.equal(stats.macroKnownCount,2);
 assert.deepEqual(stats.macros,{p:14,c:27,g:7,kcal:227});
 const store=new Store();store.setItem("alimentacao-log-"+day,JSON.stringify(logs));
 assert.deepEqual(readMealDay(day,store,plan),stats);
 assert.equal(readMealDay("2027-01-02",store,plan).recorded,false);
});
test("custom macros are optional and missing values are not silently replaced with zeros or a plan",()=>{
 assert.equal(parseOptionalMacros({p:"",c:"",g:"",kcal:""}),undefined);
 assert.equal(parseOptionalMacros({p:"10",c:"",g:"3",kcal:"100"}),undefined);
 assert.equal(parseOptionalMacros({p:"-1",c:"0",g:"0",kcal:"10"}),undefined);
 assert.deepEqual(parseOptionalMacros({p:"10",c:"20",g:"5",kcal:""}),{p:10,c:20,g:5,kcal:165});
});
