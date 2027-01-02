"use client";
import {useHealthReducedMotion} from "@/lib/use-health-motion";

import { useEffect, useRef, useState } from "react";
import "./progress-photos.css";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Image as ImageIcon, ScanLine, ShieldCheck, CalendarDays, Plus, ArrowLeftRight, Eye, Trash2, Pencil, X, ChevronRight, LoaderCircle, Download } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { todayLocalISO } from "@/lib/date-utils";
import { comparablePair, deleteHealthPhoto, getHealthPhotos, isAcceptedPhoto, PHOTO_ANGLES, photoToSilhouette, photoWeeks, putHealthPhoto, type HealthPhoto, type PhotoAngle, validPhotoDate } from "@/lib/health-photos";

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
/** A neutral placeholder symbol, never a representation or measurement of the user. */
function EmptyPhotoMark(){
  return <svg className="pp-empty-mark" width="120" height="178" viewBox="0 0 120 178" aria-hidden="true" fill="none">
    <ellipse className="pp-placeholder-orbit" cx="60" cy="159" rx="45" ry="14" stroke="currentColor" strokeWidth=".7"/>
    <ellipse className="pp-placeholder-orbit" cx="60" cy="159" rx="32" ry="10" stroke="currentColor" strokeWidth=".7" strokeDasharray="2 4"/>
    <path d="M60 9v150M14 87h92" stroke="currentColor" strokeWidth=".6" strokeDasharray="2 5" opacity=".42"/>
    <circle cx="60" cy="27" r="15" fill="currentColor" fillOpacity=".09" stroke="currentColor" strokeWidth="1"/>
    <path d="M39 49Q60 39 81 49L86 82 92 103Q94 111 86 112Q83 112 81 107L71 83L74 97L73 145Q73 155 66 155L60 107 54 155Q47 155 47 145L46 97 49 83 39 107Q37 112 34 112Q26 111 28 103L34 82Z" fill="currentColor" fillOpacity=".08" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round"/>
    <path d="M10 28V12h16m84 16V12H94M10 140v18h16m84-18v18H94" stroke="currentColor" strokeWidth=".9" strokeLinecap="round" opacity=".55"/>
  </svg>;
}
function PhotoFrame({photo,original,title}:{photo?:HealthPhoto;original:boolean;title:string}){
  const url=useObjectUrl(photo?(original?photo.original:photo.silhouette):null);
  const reduced=useHealthReducedMotion();
  return <figure className="pp-frame">
    <figcaption className="pp-frame-caption"><span>{title}</span>{photo&&<time dateTime={photo.date}>{dateLabel(photo.date)}</time>}</figcaption>
    <div className={"pp-stage"+(url?" pp-stage-filled":"")}>
      <span className="pp-corner pp-corner-tl"/><span className="pp-corner pp-corner-tr"/><span className="pp-corner pp-corner-bl"/><span className="pp-corner pp-corner-br"/>
      <AnimatePresence mode="wait">
        {url?<motion.div key={photo?.id+String(original)} initial={reduced?false:{opacity:0,scale:.985}} animate={{opacity:1,scale:1}} exit={{opacity:0}} transition={{duration:.24}} className="pp-image">
          {/* Object-URL only. Never send a photo to an image optimizer. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={original?"Foto de acompanhamento original":"Silhueta ilustrativa do registro"} draggable={false}/>
        </motion.div>:<motion.div key="empty" initial={false} animate={{opacity:1}} className="pp-empty">
          {photo?<ScanLine size={38} strokeWidth={1.1}/>:<EmptyPhotoMark/>}
          <p>{photo?"Silhueta ainda não disponível":"Sem registro nesta data"}</p>
          {!photo&&<small>Ilustração genérica</small>}
        </motion.div>}
      </AnimatePresence>
      {photo&&url&&<span className="pp-stage-index">{original?"ORIGINAL":"SILHUETA"}</span>}
    </div>
  </figure>;
}
function IconButton({label,onClick,children}:{label:string;onClick:()=>void;children:React.ReactNode}){
  return <button title={label} aria-label={label} onClick={onClick} type="button" className="pp-icon-btn">{children}</button>;
}
export default function ProgressPhotos(){
  const [rows,setRows]=useState<HealthPhoto[]>([]);
  const [angle,setAngle]=useState<PhotoAngle>("frente");
  const [before,setBefore]=useState("");
  const [after,setAfter]=useState("");
  const [original,setOriginal]=useState(false);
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
    let disposed=false,version=0,timer:number|undefined;
    const reset=(reason="")=>{
      accountRef.current=null;setAccount(null);setRows([]);setBefore("");setAfter("");setOriginal(false);setDraftFile(null);setDraftNotes("");setEditor(null);setRemove(null);setBusy(false);setMessage("");setError(reason);setLoaded(false);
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
  const earlier=matching.find(r=>r.id===before),later=matching.find(r=>r.id===after);
  const closeEditor=()=>{if(busy)return;setEditor(null);setDraftFile(null);setError("");};
  const openEditor=(photo:HealthPhoto|"new")=>{
    setEditor(photo);setDraftDate(photo==="new"?todayLocalISO():photo.date);
    setDraftAngle(photo==="new"?angle:photo.angle);setDraftNotes(photo==="new"?"":photo.notes);
    setDraftFile(null);setError("");setMessage("");
  };
  const onFile=(file?:File)=>{
    if(!file)return;
    if(!isAcceptedPhoto(file)){setError("Escolha JPG, PNG, WebP, AVIF, HEIC ou HEIF de até 20 MB.");return;}
    setError("");setDraftFile(file);
  };
  const save=async()=>{
    if(!editor||busy||!account)return;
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
      setAngle(photo.angle);setAfter(photo.id);setOriginal(false);setEditor(null);setDraftFile(null);
      setMessage(skipped?"Original guardado. Não foi possível gerar a silhueta; tente outra foto de corpo inteiro.":"Registro guardado neste dispositivo.");
    }catch{if(alive.current&&accountRef.current===owner)setError("Não foi possível salvar a foto. Verifique o formato e o espaço no navegador.");}
    finally{if(alive.current&&accountRef.current===owner)setBusy(false);}
  };
  const confirmDelete=async()=>{
    if(!remove||busy||!account)return;
    const owner=account;
    setBusy(true);setError("");
    try{await deleteHealthPhoto(owner,remove);await refresh(owner);if(alive.current&&accountRef.current===owner){setRemove(null);setMessage("Registro removido deste dispositivo.");}}
    catch{if(alive.current)setError("Não foi possível remover este registro.");}
    finally{if(alive.current&&accountRef.current===owner)setBusy(false);}
  };
  const download=(photo:HealthPhoto)=>{
    const blob=original?photo.original:photo.silhouette;if(!blob)return;
    const url=URL.createObjectURL(blob),anchor=document.createElement("a");
    anchor.href=url;anchor.download=`acompanhamento-${photo.date}-${photo.angle}.${original?(photo.original.type.split("/")[1]||"jpg"):"png"}`;
    anchor.click();window.setTimeout(()=>URL.revokeObjectURL(url),5000);
  };
  return <section id="acompanhamento-fotos" className="pp-journal" aria-labelledby="pp-title">
    <header className="pp-header">
      <div><p className="pp-kicker"><span className="pp-live-dot"/> DIÁRIO PRIVADO</p>
      <h2 id="pp-title">Acompanhamento visual</h2><p className="pp-subtitle">Escolha duas datas para revisitar seus registros semanais.</p></div>
      <button disabled={!loaded||!account||busy} type="button" onClick={()=>openEditor("new")} className="pp-primary"><Plus size={18}/> Novo registro</button>
    </header>
    <div className="pp-main">
      <div className="pp-comparison">
        <div className="pp-toolbar">
          <div role="group" aria-label="Posição da foto" className="pp-segment pp-pose-segment">
            {PHOTO_ANGLES.map(a=><button type="button" key={a.id} aria-pressed={angle===a.id} onClick={()=>{setAngle(a.id);const pair=comparablePair(rows,a.id);setBefore(pair[0]);setAfter(pair[1]);}}>{a.label}</button>)}
          </div>
          <div role="group" aria-label="Modo de visualização" className="pp-segment pp-view-segment">
            <button type="button" aria-pressed={!original} onClick={()=>setOriginal(false)}><ScanLine size={15}/> Silhueta</button>
            <button type="button" aria-pressed={original} onClick={()=>setOriginal(true)}><Eye size={15}/> Original</button>
          </div>
        </div>
        <div className="pp-stage-pair">
          <PhotoFrame key={(account??"none")+":a"} photo={earlier} original={original} title="Registro A"/>
          <PhotoFrame key={(account??"none")+":b"} photo={later} original={original} title="Registro B"/>
          <span className="pp-compare-symbol" aria-hidden="true"><ArrowLeftRight size={17}/></span>
        </div>
        <div className="pp-date-grid">
          <label>Data A<select value={before} onChange={e=>setBefore(e.target.value)}><option value="">Escolher data</option>{matching.map(r=><option key={r.id} value={r.id}>{dateLabel(r.date)}</option>)}</select></label>
          <label>Data B<select value={after} onChange={e=>setAfter(e.target.value)}><option value="">Escolher data</option>{matching.map(r=><option key={r.id} value={r.id}>{dateLabel(r.date)}</option>)}</select></label>
        </div>
        <p className="pp-legend"><ScanLine size={15}/> Silhueta meramente ilustrativa, gerada no aparelho; não mede músculos, gordura ou saúde.</p>
      </div>
      <aside className="pp-history">
        <div className="pp-history-heading"><div><span className="pp-kicker"><CalendarDays size={12}/> SEU HISTÓRICO</span><h3>Linha do tempo</h3></div></div>
        <div className="pp-history-count" aria-label={`${weeks.length} semanas, ${rows.length} registros`}>
          <div><strong>{String(weeks.length).padStart(2,"0")}</strong><small>{weeks.length===1?"semana":"semanas"}</small></div>
          <div><strong>{String(rows.length).padStart(2,"0")}</strong><small>{rows.length===1?"registro":"registros"}</small></div>
        </div>
        <span className="sr-only">{weeks.length} {weeks.length===1?"semana":"semanas"} • {rows.length} {rows.length===1?"registro":"registros"}</span>
        {!loaded?<p className="pp-history-empty"><LoaderCircle className="animate-spin" size={20}/> Carregando registros…</p>:!weeks.length?<div className="pp-history-empty">
          <div className="pp-empty-orbit"><ImageIcon size={25} strokeWidth={1.2}/></div>
          <strong>Seu primeiro registro</strong><p>Adicione uma foto quando quiser acompanhar sua evolução.</p>
          {account&&<button type="button" onClick={()=>openEditor("new")} disabled={busy} className="pp-text-btn">Adicionar foto <ChevronRight size={15}/></button>}
        </div>:<div className="pp-timeline">
          {weeks.map(week=><div key={week.date} className="pp-week"><div className="pp-week-heading"><span/> Semana de {dateLabel(week.date)}</div>
            {week.photos.map(photo=><motion.article layout={!reduced} key={photo.id} className="pp-record" data-active={photo.id===after}>
              <button type="button" onClick={()=>{setAngle(photo.angle);setAfter(photo.id);setBefore(rows.find(r=>r.angle===photo.angle&&r.date<photo.date)?.id??"");}} className="pp-record-select" aria-pressed={photo.id===after}>
                <span><strong>{dateLabel(photo.date)}</strong><small>{PHOTO_ANGLES.find(a=>a.id===photo.angle)?.label} · {photo.silhouette?"silhueta pronta":"original guardado"}</small></span><ChevronRight size={16}/>
              </button>
              {photo.notes&&<p className="pp-record-notes">{photo.notes}</p>}
              <div className="pp-record-actions">
                <IconButton label="Editar registro" onClick={()=>openEditor(photo)}><Pencil size={15}/></IconButton>
                {(original||photo.silhouette)&&<IconButton label={original?"Baixar original":"Baixar silhueta"} onClick={()=>download(photo)}><Download size={16}/></IconButton>}
                <IconButton label="Remover registro" onClick={()=>{setError("");setRemove(photo.id);}}><Trash2 size={15}/></IconButton>
              </div>
            </motion.article>)}
          </div>)}
        </div>}
        <div className="pp-privacy"><ShieldCheck size={19}/><div><strong>Só neste dispositivo</strong><p>Fotos e anotações ficam apenas nesta conta, navegador e endereço. Limpar os dados do navegador pode apagar os registros; faça uma cópia se quiser guardar.</p></div></div>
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
              <p className="pp-small-note"><ShieldCheck size={15}/> A imagem fica privada neste navegador. A análise acontece aqui, sem enviar a foto.</p>{editor!=="new"&&!editor.silhouette&&<p className="pp-small-note"><ScanLine size={15}/> Ao salvar, tentaremos gerar a silhueta novamente usando o original guardado.</p>}
            </div>
          </div>
          {error&&<p role="alert" className="pp-error">{error}</p>}
          <button type="button" disabled={busy||(!draftFile&&editor==="new")} onClick={save} className="pp-primary pp-save">{busy?<><LoaderCircle className="animate-spin" size={17}/> Processando aqui…</>:<>Salvar registro</>}</button>
        </motion.div>
      </motion.div>}
      {remove&&<motion.div initial={reduced?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="pp-modal-back pp-delete-back" onClick={()=>!busy&&setRemove(null)}>
        <div ref={deleteDialog} role="alertdialog" aria-modal="true" aria-label="Confirmar remoção" onClick={e=>e.stopPropagation()} className="pp-modal pp-delete">
          <h3>Remover este registro?</h3><p>O original, a silhueta e as anotações escolhidas serão apagados deste dispositivo. Os demais registros ficam intactos.</p>
          {error&&<p role="alert" className="pp-error">{error}</p>}
          <div className="pp-delete-actions"><button type="button" onClick={()=>setRemove(null)} disabled={busy} className="pp-secondary">Cancelar</button><button type="button" onClick={confirmDelete} disabled={busy} className="pp-danger">Remover</button></div>
        </div>
      </motion.div>}
    </AnimatePresence>
  </section>;
}
