import {norm} from "./model.mjs?v=14";
export const defaultColors={Trabalho:"#377CCA",Estudos:"#413CA3",Leitura:"#3BBE72","Inglês":"#16A393",Treino:"#EAB30A",Pessoal:"#9262EB",Hobbies:"#FA3F6E","Alimentação":"#81BE28","Água":"#39A9DB","Filmes e séries":"#7664C9",Compras:"#CF574D",Viagens:"#3382CA",Financeiro:"#1A8E73",Metas:"#F1AA14","Self care":"#E14E85"};
const oldColors={Trabalho:"#BE9CFF",Estudos:"#74BEFF",Leitura:"#8DF19A","Inglês":"#61E6EB",Treino:"#FFC263",Pessoal:"#FF8EBE",Hobbies:"#F7A7FF","Alimentação":"#E5F56C","Filmes e séries":"#B4A9FF",Compras:"#FFB18D",Viagens:"#72DBFF",Financeiro:"#55EAB9",Metas:"#FAE365","Self care":"#FF9DAA"};
export const validColor=c=>typeof c==="string"&&/^#[\da-f]{6}$/i.test(c);
export function paletteFor(db){
 const map=new Map(Object.entries(defaultColors));
 if(Array.isArray(db.categories))for(const c of db.categories){if(c&&typeof c.name==="string"&&validColor(c.color)){if(c.hidden)map.delete(c.name);else map.set(c.name,Object.hasOwn(oldColors,c.name)&&c.color.toUpperCase()===oldColors[c.name]?defaultColors[c.name]:c.color);}}
 for(const x of [...Object.values(db.days??{}).flatMap(v=>v.items),...(db.inbox??[])])if(!map.has(x.area))map.set(x.area,defaultColors.Pessoal);
 return Object.fromEntries(map);
}
export function updateCategories(db,items){
 if(!Array.isArray(items)||items.length>32||items.some(x=>!x.name||x.name.length>40||!validColor(x.color))||
    new Set(items.map(x=>norm(x.name))).size!==items.length)throw Error("Preencha um nome diferente e uma cor para cada categoria.");
 const originalNames=new Set(Object.keys(defaultColors));
 const nextNames=new Set(items.map(x=>x.name));
 // The speech parser's defaults are aliased to renamed categories without changing older entries in unrelated areas.
 const renames=new Map(items.filter(x=>x.old&&x.old!==x.name).map(x=>[x.old,x.name]));
 const implicit=Array.isArray(db.categories)?db.categories.filter(x=>x.hidden&&originalNames.has(x.name)&&!nextNames.has(x.name)):[];
 const renamedDefaults=items.filter(x=>x.old&&x.old!==x.name&&originalNames.has(x.old)&&!nextNames.has(x.old)).map(x=>({name:x.old,color:defaultColors[x.old],hidden:true,alias:x.name}));
 const hidden=[...implicit.map(x=>({...x,alias:renames.get(x.alias)??x.alias})),...renamedDefaults];
 for(const val of Object.values(db.days)){
  for(const x of val.items)if(renames.has(x.area))x.area=renames.get(x.area);
  for(const q of val.questions)if(renames.has(q.x.area))q.x.area=renames.get(q.x.area);
 }
 for(const x of (db.inbox??[]))if(renames.has(x.area))x.area=renames.get(x.area);
 db.categories=[...items.map(({name,color})=>({name,color})),...hidden];return db;
}
