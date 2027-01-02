"use client";
import {useState,useEffect,type ReactNode} from "react";
import {BookOpen,Camera,ChevronLeft,ChevronRight} from "lucide-react";
import type {Book} from "./reading-model";
type Face="front"|"spine"|"back";
const faces:Face[]=["front","spine","back"];
const labels={front:"Capa",spine:"Lombada",back:"Contracapa"};
function safeImage(s:unknown){return typeof s==="string"&&/^(https?:\/\/|data:image\/(?:png|jpeg|webp|gif);base64,)/i.test(s)?s:undefined;}
function EditionImage({url,label}:{url?:string;label:string}){
 const [bad,setBad]=useState(false);useEffect(()=>setBad(false),[url]);
 return url&&!bad?<img src={url} alt={label+" original"} decoding="async" loading="eager" onError={()=>setBad(true)} onLoad={e=>{if(e.currentTarget.naturalWidth<6)setBad(true);}}/>:<div className="rl-edition-unavailable"><BookOpen size={23}/><span>{label} original indisponível</span></div>;
}
export default function BookEditionStage({book,front,onTurn,onPhoto}:{book:Book;front:ReactNode;onTurn:()=>void;onPhoto:(face:"spine"|"back",file:File)=>void}){
 const [face,setFace]=useState<Face>("front");useEffect(()=>setFace("front"),[book.id]);
 const side=face==="spine"?safeImage(book.spineUrl):face==="back"?safeImage(book.backCoverUrl):safeImage(book.coverUrl);
 const change=(value:Face)=>{if(value!==face){onTurn();setFace(value);}};
 return <div className="rl-edition-stage" aria-label="Visualização do exemplar">
  <div className="rl-edition-viewport">
   <button className="rl-edition-nav prev" type="button" aria-label="Face anterior" onClick={()=>change(faces[(faces.indexOf(face)+2)%3])}><ChevronLeft size={22}/></button>
   <button type="button" className={"rl-edition-object view-"+face} onClick={()=>change(faces[(faces.indexOf(face)+1)%3])} aria-label={"Exibir próxima face; atual: "+labels[face]}>
    <span className="rl-edition-mesh">
     <span className="rl-edition-face front">{front}</span>
     <span className="rl-edition-face back"><EditionImage url={safeImage(book.backCoverUrl)} label="Contracapa"/></span>
     <span className="rl-edition-face spine"><EditionImage url={safeImage(book.spineUrl)} label="Lombada"/></span>
     <span className="rl-edition-face paper" aria-hidden="true"/>
    </span>
   </button>
   <button className="rl-edition-nav next" type="button" aria-label="Próxima face" onClick={()=>change(faces[(faces.indexOf(face)+1)%3])}><ChevronRight size={22}/></button>
  </div>
  <div className="rl-edition-switch" role="group" aria-label="Face do livro">{faces.map(f=><button type="button" key={f} aria-pressed={f===face} onClick={()=>change(f)}>{labels[f]}</button>)}</div>
  {face!=="front"&&<div className="rl-original-note">{!side&&<small>O catálogo não forneceu a imagem desta face. Não substituímos por uma ilustração.</small>}<label className="rl-file-button"><Camera size={16}/> {side?"Atualizar foto original":"Fotografar "+labels[face].toLowerCase()}<input type="file" accept="image/*" capture="environment" onChange={e=>{const f=e.target.files?.[0];if(f)onPhoto(face,f);}}/></label></div>}
 </div>;
}
