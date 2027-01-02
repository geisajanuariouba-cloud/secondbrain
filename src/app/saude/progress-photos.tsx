"use client";
import {useHealthData,examplePhotoRows} from "@/lib/health-example";
import {contourFromSilhouette} from "@/lib/health-evolution";
import EvolutionTraining from "./evolution-training";
import {useHealthReducedMotion} from "@/lib/use-health-motion";

import { useEffect, useId, useRef, useState } from "react";
import "./progress-photos.css";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { Camera, Image as ImageIcon, ScanLine, ShieldCheck, CalendarDays, Plus, ArrowLeftRight, Eye, Columns2, Grid2X2, Aperture, ChevronLeft, Activity, Ruler, Images, Trash2, Pencil, X, ChevronRight, LoaderCircle, Download } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { playHealthFeedback } from "@/lib/health-feedback";
import { todayLocalISO } from "@/lib/date-utils";
import { comparablePair, deleteHealthPhoto, getHealthPhotos, isAcceptedPhoto, PHOTO_ANGLES, photoToSilhouette, photoWeeks, putHealthPhoto, type HealthPhoto, type PhotoAngle, validPhotoDate, weekOf } from "@/lib/health-photos";

function dateLabel(date:string){return new Date(date+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"numeric"});}
function useObjectUrl(blob?:Blob|null){
  const [entry,setEntry]=useState<{blob:Blob;url:string}|null>(null);
  useEffect(()=>{
    if(!blob){setEntry(null);return;}
    const created=URL.createObjectURL(blob);setEntry({blob,url:created});
    return ()=>URL.revokeObjectURL(created);
  },[blob]);
  return entry&&entry.blob===blob?entry.url:"";
}
/** Only the existing derived mask is outlined. Never inspect the original's texture or infer anatomy. */
function useVisualUrl(photo:HealthPhoto|undefined,original:boolean){
  const source=original?null:photo?.silhouette??null;
  const [entry,setEntry]=useState<{source:Blob;outline:Blob|null}|null>(null);
  useEffect(()=>{
    let alive=true;
    if(!source){setEntry(null);return;}
    void contourFromSilhouette(source).then(outline=>{if(alive)setEntry({source,outline});});
    return()=>{alive=false;};
  },[source]);
  const prepared=!!source&&entry?.source===source;
  const url=useObjectUrl(original?photo?.original??null:prepared?entry!.outline:null);
  return {url,loading:!!source&&!prepared};
}
/** Optical motif for empty photo slots. Decorative, never a person or body measurement. */
function EmptyPhotoMark(){
  const id=useId().replace(/:/g,"");
  return <svg className="pp-empty-mark" width="250" height="250" viewBox="0 0 260 260" aria-hidden="true" fill="none">
    <defs>
      <radialGradient id={id+"halo"}><stop stopColor="var(--pp-lens-lit)" stopOpacity=".96"/><stop offset=".55" stopColor="var(--pp-lens-lit)" stopOpacity=".32"/><stop offset="1" stopColor="var(--pp-lens-lit)" stopOpacity="0"/></radialGradient>
      <linearGradient id={id+"rim"} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f5fbff"/><stop offset=".26" stopColor="#a2c5e7"/><stop offset=".56" stopColor="#416b9d"/><stop offset="1" stopColor="#162d53"/></linearGradient>
      <radialGradient id={id+"glass"} cx=".37" cy=".28"><stop stopColor="#c9e1fa" stopOpacity=".8"/><stop offset=".42" stopColor="#699acf" stopOpacity=".8"/><stop offset=".76" stopColor="#214b85"/><stop offset="1" stopColor="#132d54"/></radialGradient>
      <linearGradient id={id+"blade"} x1=".1" y1="0" x2=".84" y2="1"><stop stopColor="#709fce"/><stop offset=".5" stopColor="#345d91"/><stop offset="1" stopColor="#19365d"/></linearGradient>
      <linearGradient id={id+"shine"}><stop stopColor="white" stopOpacity=".75"/><stop offset="1" stopColor="#c5ddfa" stopOpacity="0"/></linearGradient>
      <filter id={id+"shadow"} x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="12" stdDeviation="13" floodColor="#0e2d54" floodOpacity=".28"/></filter>
    </defs>
    <circle cx="130" cy="130" r="128" fill={`url(#${id}halo)`}/>
    <circle cx="130" cy="130" r="116" stroke="currentColor" strokeWidth=".5" opacity=".36"/>
    <circle className="pp-optical-ticks" cx="130" cy="130" r="108" stroke="currentColor" strokeDasharray="1 8" strokeWidth="2" opacity=".6"/>
    <path d="M130 8v21m0 202v21M8 130h21m202 0h21" stroke="currentColor" strokeWidth=".7" opacity=".55"/>
    <g filter={`url(#${id}shadow)`}>
      <circle cx="130" cy="130" r="92" fill={`url(#${id}rim)`} stroke="#9bbfe3" strokeWidth="1.6"/>
      <circle cx="130" cy="130" r="84" fill="#203d66"/>
      <circle cx="130" cy="130" r="76" fill={`url(#${id}glass)`} stroke="#b5d0ed" strokeWidth=".6"/>
      <circle cx="130" cy="130" r="68" fill="#0a1f3e" stroke="#87b1dd" strokeWidth="1" opacity=".96"/>
      <g className="pp-aperture-blades">
        {Array.from({length:6},(_,i)=><path key={i} transform={`rotate(${i*60} 130 130)`} d="M130 66Q172 66 187 101L146 131 107 104Z" fill={`url(#${id}blade)`} stroke="#8cb8e0" strokeOpacity=".38" strokeWidth=".8"/>)}
      </g>
      <path d="M130 105 152 117 152 143 130 156 108 143 108 117Z" fill="#102742" stroke="#4477ae" strokeWidth="1.2"/>
      <path d="M73 99Q107 51 162 75" stroke={`url(#${id}shine)`} strokeWidth="4" strokeLinecap="round"/>
      <circle cx="104" cy="98" r="13" fill="#92c7ed" opacity=".16"/>
      <circle cx="155" cy="161" r="6" fill="#aacdf4" opacity=".25"/>
    </g>
  </svg>;
}
function PhotoFrame({photo,original,title}:{photo?:HealthPhoto;original:boolean;title:string}){
  const {url,loading}=useVisualUrl(photo,original);
  const reduced=useHealthReducedMotion();
  return <figure className="pp-frame">
    <figcaption className="pp-frame-caption"><span><i>{title.endsWith("A")||original&&title==="Foto original"?"01":"02"}</i>{title}</span>{photo&&<time dateTime={photo.date}>{dateLabel(photo.date)}</time>}</figcaption>
    <div className={"pp-stage"+(url?" pp-stage-filled":"")}>
      <span className="pp-stage-grid" aria-hidden="true"/><span className="pp-corner pp-corner-tl"/><span className="pp-corner pp-corner-tr"/><span className="pp-corner pp-corner-bl"/><span className="pp-corner pp-corner-br"/>
      <AnimatePresence mode="wait">
        {url?<motion.div key={photo?.id+String(original)} layoutId={!reduced&&photo&&title.endsWith("B")?`pp-photo-${photo.id}-${original}`:undefined} initial={reduced?false:{opacity:0,scale:.96,y:5}} animate={{opacity:1,scale:1,y:0}} exit={{opacity:0}} transition={{duration:.28}} className="pp-image">
          {/* Object-URL only. Never send a photo to an image optimizer. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={original?"Foto de acompanhamento original":"Contorno visual do registro"} draggable={false}/>
        </motion.div>:<motion.div key="empty" initial={false} animate={{opacity:1}} className="pp-empty">
          {photo?<ScanLine size={38} strokeWidth={1.1}/>:<EmptyPhotoMark/>}
          <p>{loading?"Preparando contorno…":photo?"Contorno ainda não disponível":"Sem registro nesta data"}</p>
          {!photo&&<small>Use uma foto do seu diário.</small>}
        </motion.div>}
      </AnimatePresence>
      {photo&&url&&<span className="pp-stage-index">{original?"ORIGINAL":"CONTORNO"}</span>}
    </div>
  </figure>;
}
function offsetDate(date:string,days:number){
  const value=new Date(date+"T12:00:00Z");value.setUTCDate(value.getUTCDate()+days);return value.toISOString().slice(0,10);
}
function RollImage({photo,original,description}:{photo:HealthPhoto;original:boolean;description:string}){
  const {url,loading}=useVisualUrl(photo,original);
  return url?// eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={description} draggable={false} loading="lazy"/>:<span className="pp-roll-missing"><ScanLine size={24} strokeWidth={1.3}/><small>{loading?"Preparando":"Sem contorno"}</small></span>;
}
function WeekMiniPhoto({photo,original}:{photo:HealthPhoto;original:boolean}){
  const {url,loading}=useVisualUrl(photo,original);
  return url?// eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" aria-hidden="true" draggable={false} loading="lazy"/>:<ScanLine size={13} strokeWidth={1.5}/>;
}
function WeekCalendar({week,photos,original,selected,onWeek,onSelect}:{week:string;photos:HealthPhoto[];original:boolean;selected?:string;onWeek:(week:string)=>void;onSelect:(photo:HealthPhoto)=>void}){
  const reduced=useHealthReducedMotion();const weekdays=["S","T","Q","Q","S","S","D"];
  const days=Array.from({length:7},(_,i)=>offsetDate(week,i));
  return <div className="pp-week-calendar">
    <div className="pp-week-cal-head"><div><CalendarDays size={15}/><span>Semana de {new Date(week+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"})}</span></div><div className="pp-week-controls"><button type="button" aria-label="Semana anterior de fotos" onClick={()=>onWeek(offsetDate(week,-7))}><ChevronLeft size={15}/></button><button type="button" aria-label="Próxima semana de fotos" onClick={()=>onWeek(offsetDate(week,7))}><ChevronRight size={15}/></button></div></div>
    <div className="pp-week-days">
      {days.map((date,i)=>{
        const daily=photos.filter(p=>p.date===date);const photo=daily.find(p=>p.id===selected)??daily[0];
        return <div className="pp-week-day" key={date}><span>{weekdays[i]}</span><motion.button type="button" disabled={!photo} whileHover={reduced||!photo?{}:{y:-2}} aria-label={`${dateLabel(date)}: ${daily.length} registro(s)`} aria-pressed={!!photo&&selected===photo.id} onClick={()=>photo&&onSelect(photo)} className="pp-week-thumb" data-today={date===todayLocalISO()}>{photo?<WeekMiniPhoto photo={photo} original={original}/>:<span className="pp-week-empty"/>}<b>{Number(date.slice(-2))}</b>{daily.length>1&&<i>{daily.length}</i>}</motion.button></div>
      })}
    </div>
  </div>;
}
function CameraRoll({photos,original,focused,onFocus,onChoose,onEdit,onDelete,onDownload,example=false}:{example?:boolean;photos:HealthPhoto[];original:boolean;focused:string;onFocus:(photo:HealthPhoto)=>void;onChoose:(photo:HealthPhoto)=>void;onEdit:(photo:HealthPhoto)=>void;onDelete:(photo:HealthPhoto)=>void;onDownload:(photo:HealthPhoto)=>void}){
  const reduced=useHealthReducedMotion();const index=Math.max(0,photos.findIndex(p=>p.id===focused));const active=photos[index];const pointer=useRef<number|null>(null);const suppressClick=useRef(false);
  const rail=useRef<HTMLDivElement>(null);
  const move=(delta:number)=>{const next=photos[Math.max(0,Math.min(photos.length-1,index+delta))];if(next&&next.id!==active?.id)onFocus(next);};
  useEffect(()=>{const target=rail.current?.querySelector<HTMLElement>('[data-current="true"]');if(target&&rail.current){const holder=rail.current;const left=target.getBoundingClientRect().left-holder.getBoundingClientRect().left+holder.scrollLeft-(holder.clientWidth-target.offsetWidth)/2;holder.scrollTo({left:Math.max(0,left),behavior:reduced?"instant":"smooth"});}},[index,reduced]);
  if(!active)return null;
  return <div className="pp-camera-roll">
    <div className="pp-roll-meta"><div><span className="pp-rec-dot"/><span>ROLO DE IMAGENS</span></div><span>{String(index+1).padStart(2,"0")} <i>/</i> {String(photos.length).padStart(2,"0")}</span></div>
    <div className="pp-coverflow" onPointerDown={e=>{pointer.current=e.clientX;suppressClick.current=false;}} onPointerUp={e=>{if(pointer.current===null)return;const dx=e.clientX-pointer.current;pointer.current=null;if(Math.abs(dx)>45){suppressClick.current=true;move(dx<0?1:-1);}}} onPointerCancel={()=>{pointer.current=null;}} onClickCapture={e=>{if(suppressClick.current){e.preventDefault();e.stopPropagation();suppressClick.current=false;}}}>
      <div className="pp-coverflow-floor" aria-hidden="true"/>
      {photos.map((photo,i)=>{
        const distance=i-index;if(Math.abs(distance)>2)return null;
        const current=distance===0;const x=distance===0?0:distance*49;
        return <motion.button type="button" className="pp-roll-card" key={photo.id} layoutId={!reduced?`pp-photo-${photo.id}-${original}`:undefined} data-front={current} style={{zIndex:10-Math.abs(distance)}} aria-label={current?`Comparar registro de ${dateLabel(photo.date)}`:`Selecionar registro de ${dateLabel(photo.date)}`} onClick={()=>current?onChoose(photo):onFocus(photo)}
          initial={false} animate={{x:`${x}%`,scale:current?1:Math.abs(distance)===1?.76:.59,rotateY:reduced?0:distance<0?31:distance>0?-31:0,y:Math.abs(distance)*5,opacity:Math.abs(distance)===2?.67:1}} transition={reduced?{duration:0}:{type:"spring",stiffness:230,damping:26,mass:.72}}>
          <div className="pp-roll-print" data-front={current}><RollImage photo={photo} original={original} description={original?"Original do registro da galeria":"Contorno do registro da galeria"}/></div><span className="pp-roll-date"><strong>{dateLabel(photo.date)}</strong><small>{PHOTO_ANGLES.find(a=>a.id===photo.angle)?.label}</small></span>
        </motion.button>;
      })}
      <button className="pp-flow-arrow pp-flow-prev" type="button" disabled={index===0} aria-label="Registro anterior no rolo" onClick={()=>move(-1)}><ChevronLeft size={20}/></button>
      <button className="pp-flow-arrow pp-flow-next" type="button" disabled={index===photos.length-1} aria-label="Próximo registro no rolo" onClick={()=>move(1)}><ChevronRight size={20}/></button>
    </div>
    <div className="pp-roll-current">
      <div><time dateTime={active.date}>{dateLabel(active.date)}</time><p>{active.notes||PHOTO_ANGLES.find(a=>a.id===active.angle)?.label}</p></div>
      <div className="pp-roll-actions"><button type="button" className="pp-primary" onClick={()=>onChoose(active)}><ArrowLeftRight size={15}/> Comparar</button>{!example&&<><IconButton label="Editar registro" onClick={()=>onEdit(active)}><Pencil size={15}/></IconButton>{(original||active.silhouette)&&<IconButton label={original?"Baixar original":"Baixar contorno"} onClick={()=>onDownload(active)}><Download size={15}/></IconButton>}<IconButton label="Remover registro" onClick={()=>onDelete(active)}><Trash2 size={15}/></IconButton></>}</div>
    </div>
    <div className="pp-roll-rail" ref={rail} aria-label="Miniaturas dos registros">
      {photos.map(photo=><button key={photo.id} type="button" data-current={photo.id===active.id} aria-label={`Abrir registro de ${dateLabel(photo.date)} na comparação`} aria-pressed={photo.id===active.id} onClick={()=>onChoose(photo)}><RollImage photo={photo} original={original} description=""/><span>{new Date(photo.date+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})}</span></button>)}
    </div>
  </div>;
}
function IconButton({label,onClick,children}:{label:string;onClick:()=>void;children:React.ReactNode}){
  return <button title={label} aria-label={label} onClick={onClick} type="button" className="pp-icon-btn">{children}</button>;
}
function PhotoJournal(){
 const {example}=useHealthData();
  const [rows,setRows]=useState<HealthPhoto[]>([]);
  const [angle,setAngle]=useState<PhotoAngle>("frente");
  const [mode,setMode]=useState<"compare"|"pair"|"gallery">("compare");
  const [rollFocus,setRollFocus]=useState("");
  const [calendarWeek,setCalendarWeek]=useState(()=>weekOf(todayLocalISO()));
  const [before,setBefore]=useState("");
  const [after,setAfter]=useState("");
  const [original,setOriginal]=useState(false);
  const [photoPreset,setPhotoPreset]=useState<"week"|"month"|"custom">("custom");
  const [busy,setBusy]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const [account,setAccount]=useState<string|null>(null);
  const accountRef=useRef<string|null>(null);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [editor,setEditor]=useState<HealthPhoto|"new"|null>(null);
  const [remove,setRemove]=useState<string|null>(null);
  const [draftDate,setDraftDate]=useState(todayLocalISO);
  const [draftAngle,setDraftAngle]=useState<PhotoAngle>("frente");
  const [draftNotes,setDraftNotes]=useState("");
  const [draftFile,setDraftFile]=useState<File|null>(null);
  const fileRef=useRef<HTMLInputElement>(null),cameraRef=useRef<HTMLInputElement>(null);
  const editorDialog=useRef<HTMLDivElement>(null),deleteDialog=useRef<HTMLDivElement>(null);
  const alive=useRef(true);
  const reduced=useHealthReducedMotion();
  const draftUrl=useObjectUrl(draftFile??(editor&&editor!=="new"?editor.original:null));
  const refresh=async(accountId:string)=>{
    const records=await getHealthPhotos(accountId);
    if(alive.current&&accountRef.current===accountId)setRows(records);
    return records;
  };
  useEffect(()=>{
    alive.current=true;
    if(example){setAccount("example");accountRef.current="example";setRows(examplePhotoRows(todayLocalISO()));setLoaded(true);return()=>{alive.current=false;accountRef.current=null;};}
    let disposed=false,version=0,timer:number|undefined;
    const reset=(reason="")=>{
      accountRef.current=null;setAccount(null);setRows([]);setBefore("");setAfter("");setOriginal(false);setPhotoPreset("custom");setMode("compare");setRollFocus("");setCalendarWeek(weekOf(todayLocalISO()));setDraftFile(null);setDraftNotes("");setEditor(null);setRemove(null);setBusy(false);setMessage("");setError(reason);setLoaded(false);
    };
    const fail=()=>{reset("Entre na sua conta para abrir este diário privado.");setLoaded(true);};
    try{
      const supabase=createClient();
      const verify=async()=>{
        const current=++version;
        try{
          const {data,error}=await supabase.auth.getUser();
          if(disposed||version!==current)return;
          if(error||!data.user?.id){fail();return;}
          const id=data.user.id;
          reset();
          const records=await getHealthPhotos(id);
          if(disposed||version!==current)return;
          accountRef.current=id;setAccount(id);setRows(records);setLoaded(true);
        }catch{if(!disposed&&version===current){reset("Diário privado indisponível neste navegador.");setLoaded(true);}}
      };
      void verify();
      const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
        if(disposed)return;
        if(event==="SIGNED_OUT"){version++;if(timer!==undefined)window.clearTimeout(timer);fail();return;}
        if(session?.user.id===accountRef.current)return;
        if(event==="INITIAL_SESSION")return; // initial verification already checks server-side identity
        version++;reset();
        if(timer!==undefined)window.clearTimeout(timer);
        timer=window.setTimeout(()=>void verify(),0);
      });
      return()=>{disposed=true;alive.current=false;accountRef.current=null;if(timer!==undefined)window.clearTimeout(timer);subscription.unsubscribe();};
    }catch{fail();return()=>{disposed=true;alive.current=false;accountRef.current=null;};}
  },[]);
  useEffect(()=>{
    const [a,b]=comparablePair(rows,angle);
    setBefore(prev=>rows.some(r=>r.id===prev&&r.angle===angle)?prev:a);
    setAfter(prev=>rows.some(r=>r.id===prev&&r.angle===angle)?prev:b);
  },[rows,angle]);
  useEffect(()=>{
    const dialog=remove?deleteDialog.current:editor?editorDialog.current:null;
    if(!dialog)return;
    const previous=document.activeElement as HTMLElement|null;
    const focusable=()=>Array.from(dialog.querySelectorAll<HTMLElement>("button:not(:disabled), input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex='0']")).filter(el=>el.getClientRects().length);
    focusable()[0]?.focus();
    const listener=(e:KeyboardEvent)=>{
      if(e.key==="Escape"&&!busy){e.preventDefault();if(remove)setRemove(null);else{setEditor(null);setDraftFile(null);}setError("");}
      if(e.key==="Tab"){
        const elements=focusable(),first=elements[0],last=elements[elements.length-1];
        if(e.shiftKey&&document.activeElement===first&&last){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&document.activeElement===last&&first){e.preventDefault();first.focus();}
      }
    };
    document.addEventListener("keydown",listener);
    return()=>{document.removeEventListener("keydown",listener);if(previous?.isConnected)previous.focus();};
  },[editor,remove,busy]);
  const matching=rows.filter(r=>r.angle===angle),weeks=photoWeeks(rows);
  useEffect(()=>{
    if(!rows.some(r=>r.id===rollFocus))setRollFocus(rows.find(r=>r.id===after)?.id??rows[0]?.id??"");
  },[rows,rollFocus,after]);
  useEffect(()=>{
    const focused=rows.find(r=>r.id===(mode==="gallery"?rollFocus:after));
    if(focused)setCalendarWeek(weekOf(focused.date));
  },[after,rollFocus,rows,mode]);
  const earlier=matching.find(r=>r.id===before),later=matching.find(r=>r.id===after);
  const selectedPhoto=rows.find(r=>r.id===(mode==="gallery"?rollFocus:after));
  const chooseEarlier=(photo:HealthPhoto,preset:"week"|"month")=>{
    const target=offsetDate(photo.date,preset==="week"?-7:-30);
    return matching.find(r=>r.id!==photo.id&&r.date<=target)?.id??"";
  };
  const dateGap=earlier&&later?Math.round((Date.parse(later.date+"T12:00:00Z")-Date.parse(earlier.date+"T12:00:00Z"))/86400000):null;
  const setComparisonPreset=(preset:"week"|"month"|"custom")=>{
    if(photoPreset!==preset)playHealthFeedback("select");setPhotoPreset(preset);
    if(preset!=="custom"&&later)setBefore(chooseEarlier(later,preset));
  };
  const closeEditor=()=>{if(busy)return;playHealthFeedback("close");setEditor(null);setDraftFile(null);setError("");};
  const openEditor=(photo:HealthPhoto|"new")=>{
    if(example){setMessage("Imagens fictícias: saia do exemplo para adicionar suas fotos.");return;}
    playHealthFeedback("open");setEditor(photo);setDraftDate(photo==="new"?todayLocalISO():photo.date);
    setDraftAngle(photo==="new"?angle:photo.angle);setDraftNotes(photo==="new"?"":photo.notes);
    setDraftFile(null);setError("");setMessage("");
  };
  const onFile=(file?:File)=>{
    if(!file)return;
    if(!isAcceptedPhoto(file)){setError("Escolha JPG, PNG, WebP, AVIF, HEIC ou HEIF de até 20 MB.");return;}
    setError("");setDraftFile(file);
  };
  const save=async()=>{
    if(example||!editor||busy||!account)return;
    const owner=account;
    if(!validPhotoDate(draftDate)){setError("Selecione uma data válida.");return;}
    const current=editor==="new"?null:editor;
    const source=draftFile??current?.original;
    if(!source){setError("Escolha ou tire uma foto para registrar.");return;}
    if(!isAcceptedPhoto(source)){setError("Formato de imagem não aceito.");return;}
    setBusy(true);setMessage("");setError("");
    try{
      // Validate a real decodable photo before storing; do not save malformed files.
      if(draftFile){
        const url=URL.createObjectURL(source);
        try{const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw new Error("Imagem inválida.");}
        finally{URL.revokeObjectURL(url);}
      }
      let silhouette=current?.silhouette??null;
      let skipped=false;
      if(draftFile||!current||!silhouette){
        try{silhouette=await photoToSilhouette(source);if(!silhouette)skipped=true;}catch{silhouette=null;skipped=true;}
      }
      const photo:HealthPhoto={id:current?.id??crypto.randomUUID(),date:draftDate,angle:draftAngle,notes:draftNotes.trim().slice(0,600),original:source,silhouette,createdAt:current?.createdAt??Date.now()};
      if(accountRef.current!==owner)return;
      await putHealthPhoto(owner,photo);
      await refresh(owner);
      if(!alive.current||accountRef.current!==owner)return;
      setAngle(photo.angle);setAfter(photo.id);setRollFocus(photo.id);setCalendarWeek(weekOf(photo.date));setPhotoPreset("custom");setOriginal(false);setEditor(null);setDraftFile(null);
      playHealthFeedback("success");
      setMessage(skipped?"Original guardado. Não foi possível gerar o contorno; tente outra foto de corpo inteiro.":"Registro guardado neste dispositivo.");
    }catch{if(alive.current&&accountRef.current===owner)setError("Não foi possível salvar a foto. Verifique o formato e o espaço no navegador.");}
    finally{if(alive.current&&accountRef.current===owner)setBusy(false);}
  };
  const confirmDelete=async()=>{
    if(example||!remove||busy||!account)return;
    const owner=account;
    setBusy(true);setError("");
    try{await deleteHealthPhoto(owner,remove);await refresh(owner);if(alive.current&&accountRef.current===owner){setRemove(null);playHealthFeedback("success");setMessage("Registro removido deste dispositivo.");}}
    catch{if(alive.current&&accountRef.current===owner)setError("Não foi possível remover este registro.");}
    finally{if(alive.current&&accountRef.current===owner)setBusy(false);}
  };
  const download=async(photo:HealthPhoto,kind:"original"|"outline"=original?"original":"outline")=>{
    if(example||!account)return;
    const owner=account;
    const blob=kind==="original"?photo.original:photo.silhouette?await contourFromSilhouette(photo.silhouette):null;
    if(!blob||!alive.current||accountRef.current!==owner)return;
    const url=URL.createObjectURL(blob),anchor=document.createElement("a");
    anchor.href=url;anchor.download=`acompanhamento-${photo.date}-${photo.angle}-${kind==="original"?"original":"contorno"}.${kind==="original"?(photo.original.type.split("/")[1]||"jpg"):"png"}`;
    anchor.click();playHealthFeedback("tap");window.setTimeout(()=>URL.revokeObjectURL(url),5000);
  };
  const selectPhoto=(photo:HealthPhoto)=>{
    playHealthFeedback("select");setRollFocus(photo.id);setCalendarWeek(weekOf(photo.date));setPhotoPreset("custom");
    setAngle(photo.angle);setAfter(photo.id);setBefore(rows.find(r=>r.angle===photo.angle&&r.date<photo.date)?.id??"");setMode(mode==="pair"?"pair":"compare");
  };
  const focusPhoto=(photo:HealthPhoto)=>{if(photo.id!==rollFocus){playHealthFeedback("select");setRollFocus(photo.id);setCalendarWeek(weekOf(photo.date));}};
  const changeMode=(next:"compare"|"pair"|"gallery")=>{
    if(next!==mode){playHealthFeedback("tap");if(next==="gallery")setRollFocus(after||rows[0]?.id||"");
      // Do not silently reveal any original when switching from the explicit pair view.
      if(mode==="pair"||next==="pair")setOriginal(false);
      setMode(next);
    }
  };
  const selectedRecord=mode==="gallery"?rollFocus:after;
  return <section id="acompanhamento-fotos" className="pp-journal" aria-labelledby="pp-title">
    <header className="pp-header">
      <div className="pp-header-title"><div className="pp-camera-badge" aria-hidden="true"><Aperture size={25} strokeWidth={1.55}/></div><div><p className="pp-kicker"><span className="pp-live-dot"/> DIÁRIO DE EVOLUÇÃO <span className="pp-kicker-divider"/> <ShieldCheck size={12}/> {example?"EXEMPLO":"PRIVADO"}</p>
      <h2 id="pp-title">Diário <span>fotográfico</span></h2></div></div>
      <div className="pp-header-action"><button disabled={example||!loaded||!account||busy} type="button" onClick={()=>openEditor("new")} className="pp-primary"><Plus size={18}/> Novo registro</button></div>
    </header>
    <div className="pp-control-ribbon">
      <div role="group" aria-label="Diário de imagens" className="pp-mode-tabs">
        <button type="button" aria-pressed={mode==="compare"} onClick={()=>changeMode("compare")}><Columns2 size={17}/> Comparar datas</button>
        <button type="button" aria-pressed={mode==="pair"} onClick={()=>changeMode("pair")}><ScanLine size={16}/> Foto + contorno</button>
        <button type="button" aria-pressed={mode==="gallery"} onClick={()=>changeMode("gallery")}><Grid2X2 size={17}/> Galeria de registros</button>
      </div>
      {mode!=="pair"&&<div role="group" aria-label="Modo de visualização" className="pp-segment pp-view-segment">
        <button type="button" aria-pressed={!original} onClick={()=>{if(original){playHealthFeedback("select");setOriginal(false);}}}><ScanLine size={15}/> Contorno</button>
        <button type="button" aria-pressed={original} onClick={()=>{if(!original){playHealthFeedback("select");setOriginal(true);}}}><Eye size={15}/> Original</button>
      </div>}
    </div>
    <div className="pp-main" data-mode={mode}>
      <div className="pp-comparison" key={account??"unverified"}>
        <LayoutGroup id={account??"unverified-roll"}>
        {mode==="compare"?<>
        <div className="pp-toolbar">
          <div role="group" aria-label="Intervalo das fotos" className="pp-segment pp-photo-period">
            {([["week","1 semana"],["month","1 mês"],["custom","Personalizado"]] as const).map(([p,label])=><button key={p} type="button" aria-pressed={photoPreset===p} onClick={()=>setComparisonPreset(p)}>{label}</button>)}
          </div>
          <div role="group" aria-label="Posição da foto" className="pp-segment pp-pose-segment">
            {PHOTO_ANGLES.map(a=><button type="button" key={a.id} aria-pressed={angle===a.id} onClick={()=>{if(angle!==a.id)playHealthFeedback("select");setAngle(a.id);setPhotoPreset("custom");const pair=comparablePair(rows,a.id);setBefore(pair[0]);setAfter(pair[1]);}}>{a.label}</button>)}
          </div>
        </div>
        <div className="pp-stage-pair">
          <PhotoFrame key={(account??"none")+":a"} photo={earlier} original={original} title="Registro A"/>
          <PhotoFrame key={(account??"none")+":b"} photo={later} original={original} title="Registro B"/>
          <span className="pp-compare-symbol" aria-hidden="true"><ArrowLeftRight size={17}/></span>
        </div>
        <div className="pp-date-grid">
          <label>Data A<select value={before} onChange={e=>{playHealthFeedback("select");setBefore(e.target.value);setPhotoPreset("custom");}}><option value="">Escolher data</option>{matching.map(r=><option key={r.id} value={r.id}>{dateLabel(r.date)}</option>)}</select></label>
          <label>Data B<select value={after} onChange={e=>{playHealthFeedback("select");setAfter(e.target.value);setPhotoPreset("custom");}}><option value="">Escolher data</option>{matching.map(r=><option key={r.id} value={r.id}>{dateLabel(r.date)}</option>)}</select></label>
        </div>
        {dateGap!==null?<p className="pp-actual-gap">{Math.abs(dateGap)} {Math.abs(dateGap)===1?"dia":"dias"} entre as datas registradas.</p>:photoPreset!=="custom"&&<p className="pp-actual-gap">Sem registro anterior suficiente para esse intervalo.</p>}
        </>:mode==="pair"?<>
          <div className="pp-toolbar pp-pair-controls">
            <div role="group" aria-label="Posição do contorno" className="pp-segment pp-pose-segment">{PHOTO_ANGLES.map(a=><button type="button" key={a.id} aria-pressed={angle===a.id} onClick={()=>{playHealthFeedback("select");setAngle(a.id);const [prev,next]=comparablePair(rows,a.id);setBefore(prev);setAfter(next);}}>{a.label}</button>)}</div>
            <label className="pp-pair-date"><CalendarDays size={15}/><select aria-label="Data da foto e contorno" value={after} onChange={e=>{playHealthFeedback("select");setAfter(e.target.value);}}><option value="">Escolher registro</option>{matching.map(r=><option key={r.id} value={r.id}>{dateLabel(r.date)}</option>)}</select></label>
          </div>
          <div className="pp-stage-pair pp-original-pair">
            <PhotoFrame key={(account??"none")+":original-pair"} photo={later} original={true} title="Foto original"/>
            <PhotoFrame key={(account??"none")+":contour-pair"} photo={later} original={false} title="Contorno pessoal"/>
          </div>
          <p className="pp-actual-gap"><ShieldCheck size={14}/> A mesma imagem em duas visualizações. Nenhuma análise corporal automática.</p>
        </>:<div className="pp-gallery" aria-label="Galeria semanal">
          {!weeks.length?<div className="pp-gallery-empty"><EmptyPhotoMark/><div><p className="pp-kicker">ROLO VAZIO</p><h3>Seu primeiro registro.</h3><p>Adicione uma foto para iniciar o diário.</p>{account&&<button type="button" disabled={busy} onClick={()=>openEditor("new")} className="pp-primary"><Camera size={17}/> Adicionar primeiro registro</button>}</div></div>:<CameraRoll example={example} key={account??"unverified"} photos={rows} original={original} focused={rollFocus} onFocus={focusPhoto} onChoose={selectPhoto} onEdit={openEditor} onDownload={download} onDelete={photo=>{playHealthFeedback("open");setError("");setRemove(photo.id);}}/>}
        </div>}
        </LayoutGroup>
        <p className="pp-legend"><ScanLine size={15}/> {example?"Figuras ilustrativas do exemplo, não fotografias reais nem evolução corporal.":"Contorno visual gerado no aparelho a partir da imagem; não mede músculos, gordura ou saúde."}</p>
      </div>
      <aside className="pp-history">
        <div className="pp-history-heading"><div><span className="pp-kicker"><CalendarDays size={13}/> SEU HISTÓRICO</span><h3>Calendário de fotos</h3></div><span className="pp-history-mark"><Aperture size={33} strokeWidth={1.1}/></span></div>
        <div className="pp-history-count" aria-label={`${weeks.length} semanas, ${rows.length} registros`}>
          <div><strong>{String(weeks.length).padStart(2,"0")}</strong><small>{weeks.length===1?"semana":"semanas"}</small></div>
          <div><strong>{String(rows.length).padStart(2,"0")}</strong><small>{rows.length===1?"registro":"registros"}</small></div>
        </div>
        <WeekCalendar key={account??"unverified-calendar"} week={calendarWeek} photos={rows} original={original} selected={selectedRecord} onWeek={next=>{playHealthFeedback("tap");setCalendarWeek(next);}} onSelect={photo=>mode==="gallery"?focusPhoto(photo):selectPhoto(photo)}/>
        <span className="sr-only">{weeks.length} {weeks.length===1?"semana":"semanas"} • {rows.length} {rows.length===1?"registro":"registros"}</span>
        {!loaded?<p className="pp-history-empty"><LoaderCircle className="animate-spin" size={20}/> Carregando registros…</p>:!weeks.length?<div className="pp-history-empty">
          <div className="pp-filmstrip" aria-hidden="true"><span/><span><ImageIcon size={22} strokeWidth={1.2}/></span><span/></div>
          <strong>Seu primeiro registro</strong><p>O espaço é seu. Tudo começa com uma imagem.</p>
          {account&&<button type="button" onClick={()=>openEditor("new")} disabled={busy} className="pp-text-btn">Adicionar foto <ChevronRight size={15}/></button>}
        </div>:selectedPhoto?<div className="pp-selected-print">
          <p className="pp-kicker"><ImageIcon size={13}/> REGISTRO SELECIONADO</p>
          <strong>{dateLabel(selectedPhoto.date)}</strong><span>{PHOTO_ANGLES.find(a=>a.id===selectedPhoto.angle)?.label} · {selectedPhoto.silhouette?"contorno disponível":"original guardado"}</span>
          {selectedPhoto.notes&&<p>{selectedPhoto.notes}</p>}
          {!example&&<div className="pp-record-actions"><IconButton label="Editar registro" onClick={()=>openEditor(selectedPhoto)}><Pencil size={15}/></IconButton>{mode==="pair"?<><IconButton label="Baixar original" onClick={()=>void download(selectedPhoto,"original")}><Download size={15}/></IconButton>{selectedPhoto.silhouette&&<IconButton label="Baixar contorno" onClick={()=>void download(selectedPhoto,"outline")}><ScanLine size={15}/></IconButton>}</>:((original||selectedPhoto.silhouette)&&<IconButton label={original?"Baixar original":"Baixar contorno"} onClick={()=>void download(selectedPhoto)}><Download size={15}/></IconButton>)}<IconButton label="Remover registro" onClick={()=>{playHealthFeedback("open");setError("");setRemove(selectedPhoto.id);}}><Trash2 size={15}/></IconButton></div>}
        </div>:null}
        <div className="pp-privacy"><ShieldCheck size={19}/><div><strong>{example?"Galeria de demonstração":"Só neste dispositivo"}</strong><p>{example?"Figuras em memória, descartadas ao sair. Nenhuma foto pessoal foi acessada.":"Fotos e anotações ficam apenas nesta conta, navegador e endereço. Limpar os dados do navegador pode apagar os registros; faça uma cópia se quiser guardar."}</p></div></div>
      </aside>
    </div>
    {message&&<p role="status" className="pp-status">{message}</p>}
    {error&&!editor&&!remove&&<p role="alert" className="pp-error">{error}</p>}
    <AnimatePresence key={account??"no-account"}>
      {editor&&<motion.div initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={closeEditor} className="pp-modal-back">
        <motion.div ref={editorDialog} role="dialog" aria-modal="true" aria-label={editor==="new"?"Novo acompanhamento":"Editar acompanhamento"} initial={reduced?false:{y:12,scale:.985}} animate={{y:0,scale:1}} onClick={e=>e.stopPropagation()} className="pp-modal">
          <header className="pp-modal-header"><div><p className="pp-kicker"><ShieldCheck size={13}/> REGISTRO LOCAL</p><h3>{editor==="new"?"Novo acompanhamento":"Editar acompanhamento"}</h3></div><button type="button" aria-label="Fechar registro" onClick={closeEditor} disabled={busy} className="pp-icon-btn"><X size={20}/></button></header>
          <div className="pp-modal-body">
            <div>
              <div className="pp-upload-stage">
                {draftUrl?// eslint-disable-next-line @next/next/no-img-element
                  <img src={draftUrl} alt="Prévia da foto selecionada"/>:<div className="pp-upload-empty"><Camera size={33} strokeWidth={1.2}/><span>Escolha uma foto</span></div>}
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif" className="hidden" onChange={e=>{onFile(e.target.files?.[0]);e.target.value="";}}/>
              <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{onFile(e.target.files?.[0]);e.target.value="";}}/>
              <div className="pp-upload-actions">
                <button disabled={busy} type="button" onClick={()=>fileRef.current?.click()}><ImageIcon size={16}/> Galeria</button>
                <button disabled={busy} type="button" onClick={()=>cameraRef.current?.click()}><Camera size={16}/> Câmera</button>
              </div>
            </div>
            <div className="pp-fields">
              <label>Data<input type="date" value={draftDate} disabled={busy} onChange={e=>setDraftDate(e.target.value)}/></label>
              <fieldset><legend>Posição</legend><div className="pp-segment pp-form-poses">{PHOTO_ANGLES.map(a=><button key={a.id} type="button" disabled={busy} aria-pressed={draftAngle===a.id} onClick={()=>setDraftAngle(a.id)}>{a.label}</button>)}</div></fieldset>
              <label>Anotações (opcional)<textarea value={draftNotes} disabled={busy} maxLength={600} onChange={e=>setDraftNotes(e.target.value)} placeholder="Como foi esta semana?" rows={4}/></label>
              <p className="pp-small-note"><ShieldCheck size={15}/> A imagem fica privada neste navegador. A análise acontece aqui, sem enviar a foto.</p>{editor!=="new"&&!editor.silhouette&&<p className="pp-small-note"><ScanLine size={15}/> Ao salvar, tentaremos gerar novamente o contorno usando o original guardado.</p>}
            </div>
          </div>
          {error&&<p role="alert" className="pp-error">{error}</p>}
          <button type="button" disabled={busy||(!draftFile&&editor==="new")} onClick={save} className="pp-primary pp-save">{busy?<><LoaderCircle className="animate-spin" size={17}/> Processando aqui…</>:<>Salvar registro</>}</button>
        </motion.div>
      </motion.div>}
      {remove&&<motion.div initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="pp-modal-back pp-delete-back" onClick={()=>!busy&&setRemove(null)}>
        <div ref={deleteDialog} role="alertdialog" aria-modal="true" aria-label="Confirmar remoção" onClick={e=>e.stopPropagation()} className="pp-modal pp-delete">
          <h3>Remover este registro?</h3><p>O original, o contorno e as anotações escolhidas serão apagados deste dispositivo. Os demais registros ficam intactos.</p>
          {error&&<p role="alert" className="pp-error">{error}</p>}
          <div className="pp-delete-actions"><button type="button" onClick={()=>setRemove(null)} disabled={busy} className="pp-secondary">Cancelar</button><button type="button" onClick={confirmDelete} disabled={busy} className="pp-danger">Remover</button></div>
        </div>
      </motion.div>}
    </AnimatePresence>
  </section>;
}


export default function ProgressPhotos({measurements}:{measurements?:React.ReactNode}){
 const {example}=useHealthData();
 const [tab,setTab]=useState<"training"|"photos"|"measurements">("training");
 const reduced=useHealthReducedMotion();
 useEffect(()=>{
   const legacy=()=>{if(measurements!==undefined&&["#health-legacy","#medidas"].includes(window.location.hash))setTab("measurements");};
   legacy();window.addEventListener("hashchange",legacy);window.addEventListener("popstate",legacy);
   return()=>{window.removeEventListener("hashchange",legacy);window.removeEventListener("popstate",legacy);};
 },[measurements]);
 const tabs=[{id:"training",label:"Evolução do treino",Icon:Activity},{id:"photos",label:"Fotos e contorno",Icon:Images},{id:"measurements",label:"Medidas",Icon:Ruler}] as const;
 return <section className="pp-evolution" aria-label="Evolução">
  <div className="pp-evolution-tabs" role="tablist" aria-label="Áreas da evolução">
   {tabs.filter(t=>t.id!=="measurements"||measurements!==undefined).map(({id,label,Icon})=><button type="button" key={id} role="tab" id={"evolution-tab-"+id} aria-controls={"evolution-panel-"+id} aria-selected={tab===id} onClick={()=>{if(tab!==id){playHealthFeedback("select");setTab(id);}}}><Icon size={17}/>{label}</button>)}
  </div>
  <motion.div key={tab} id={"evolution-panel-"+tab} role="tabpanel" aria-labelledby={"evolution-tab-"+tab} initial={reduced?false:{opacity:.6,y:5}} animate={{opacity:1,y:0}} transition={{duration:.22}} className="pp-evolution-panel">
   {tab==="training"?<EvolutionTraining/>:tab==="photos"?<PhotoJournal/>:<div className="pp-measurements">{measurements}</div>}
  </motion.div>
 </section>;
}
