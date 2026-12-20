import {fmt} from "./model.mjs?v=14";
import {defaultColors,paletteFor,updateCategories} from "./categories.mjs?v=17";
import {sound} from "./interaction.mjs?v=11";
const $=id=>document.getElementById(id);
let db,revision=null,ready=false,saving=false;
const message=(s,error=false)=>{$("prefsStatus").textContent=s;$("prefsStatus").classList.toggle("error",error);};
const updateControl=()=>{$("savePrefs").disabled=!ready||saving;$("categoryAdd").disabled=!ready||saving;};
function categoryRow(name,color){
 const row=document.createElement("div");row.className="category-setting";row.dataset.original=name;
 const swatch=document.createElement("input");swatch.type="color";swatch.value=color;swatch.dataset.color="";
 swatch.setAttribute("aria-label","Cor da categoria "+(name||"nova"));
 const input=document.createElement("input");input.type="text";input.maxLength=40;input.value=name;input.placeholder="Nome da nova categoria";input.dataset.name="";
 input.setAttribute("aria-label","Nome da categoria "+(name||"nova"));
 row.append(swatch,input);return row;
}
function render(){
 $("endPref").value=fmt(db.end);$("durPref").value=db.dur;$("soundPref").checked=db.sound!==false;
 $("categorySettings").replaceChildren(...Object.entries(paletteFor(db)).map(([name,color])=>categoryRow(name,color)));
}
async function load(){
 ready=false;updateControl();
 try{
  const r=await fetch("/rotina/dados",{cache:"no-store",credentials:"same-origin"});
  if(!r.ok)throw Error("Não consegui carregar. Atualize esta página para tentar novamente.");
  const b=await r.json();db=b.state??{end:1320,dur:30,days:{}};revision=b.revision??null;ready=true;render();message("");
 }catch(err){message(err.message||"Não consegui carregar as preferências.",true);}
 finally{updateControl();}
}
$("categoryAdd").onclick=()=>{
 const list=$("categorySettings");
 if(list.children.length>=32){message("Você pode ter até 32 categorias.",true);return;}
 const row=categoryRow("",defaultColors.Pessoal);list.append(row);row.querySelector("[data-name]").focus();
};
$("testSound").onclick=async()=>{
 if(!$("soundPref").checked){$("soundStatus").textContent="Ative o som para testar.";return;}
 const ok=await sound("test",true);$("soundStatus").textContent=ok?"Som de teste reproduzido.":"O navegador não liberou o áudio. Confira se a aba está sem som.";
};
$("routinePrefs").onsubmit=async e=>{
 e.preventDefault();if(!ready||saving)return;
 const m=$("endPref").value.match(/^(\d\d):(\d\d)$/),end=m?+m[1]*60+ +m[2]:0,dur=+$("durPref").value;
 if(end<540||end>1439||!Number.isInteger(dur)||dur<5||dur>180){message("Use um fim de dia a partir das 09h e uma duração de 5 a 180 minutos.",true);return;}
 let next;
 try{
  const rows=[...$("categorySettings").children].map(row=>({old:row.dataset.original,name:row.querySelector("[data-name]").value.trim(),color:row.querySelector("[data-color]").value}));
  next=updateCategories(structuredClone(db),rows);next.end=end;next.dur=dur;next.sound=$("soundPref").checked;
 }catch(err){message(err.message,true);return;}
 saving=true;updateControl();message("Salvando…");
 try{
  const res=await fetch("/rotina/dados",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision,state:next})});
  if(res.status===409){ready=false;throw Error("A Rotina mudou em outra aba. Atualize Configurações e tente de novo.");}
  if(!res.ok)throw Error("Não consegui salvar. Tente novamente.");
  const b=await res.json();revision=b.revision;db=next;render();message("Preferências salvas.");
 }catch(err){message(err.message||"Não consegui salvar.",true);}
 finally{saving=false;updateControl();}
};
void load();
