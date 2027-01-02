"use client";
import {useHealthReducedMotion} from "@/lib/use-health-motion";

import { useEffect, useRef, useState } from "react";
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
function PhotoFrame({photo,original,title}:{photo?:HealthPhoto;original:boolean;title:string}){
  const url=useObjectUrl(photo?(original?photo.original:photo.silhouette):null);
  const reduced=useHealthReducedMotion();
  return <figure className="min-w-0 space-y-3">
    <figcaption className="flex items-center justify-between gap-2 text-xs">
      <span className="font-semibold text-slate-300">{title}</span>
      {photo&&<span className="rounded-full bg-white/10 px-2 py-1 tabular-nums">{dateLabel(photo.date)}</span>}
    </figcaption>
    <div className="relative isolate grid aspect-[4/5] w-full place-items-center overflow-hidden rounded-3xl bg-[#101c29] ring-1 ring-white/10">
      <div className="pointer-events-none absolute inset-0 opacity-30" style={{backgroundImage:"linear-gradient(90deg,#a4d9ef22 1px,transparent 1px),linear-gradient(#a4d9ef22 1px,transparent 1px)",backgroundSize:"24px 24px"}}/>
      <div className="pointer-events-none absolute inset-4 rounded-2xl border border-dashed border-[#a3c6d240]"/>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,#8dd6ff19,transparent_70%)]"/>
      <AnimatePresence mode="wait">
        {url?<motion.div key={photo?.id+String(original)} initial={reduced?false:{opacity:0,scale:.96}} animate={{opacity:1,scale:1}} exit={{opacity:0}} className="absolute inset-0 flex items-center justify-center p-3">
          {/* Object-URL only. Never send a photo to an image optimizer. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={original?"Foto de acompanhamento original":"Silhueta ilustrativa do registro"} className="h-full w-full object-contain" draggable={false}/>
        </motion.div>:<motion.div key="empty" initial={{opacity:0}} animate={{opacity:1}} className="z-10 px-5 text-center text-slate-400">
          <ScanLine size={36} strokeWidth={1.2} className="mx-auto mb-3 text-[#95bfd1]"/><p className="text-xs leading-relaxed">{photo?"Silhueta ainda não disponível":"Sem registro nesta data"}</p>
        </motion.div>}
      </AnimatePresence>
    </div>
  </figure>;
}
function IconButton({label,onClick,children}:{label:string;onClick:()=>void;children:React.ReactNode}){
  return <button title={label} aria-label={label} onClick={onClick} type="button" className="grid min-h-11 min-w-11 place-items-center rounded-xl bg-white/10 transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200">{children}</button>;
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
  return <section id="acompanhamento-fotos" className="relative isolate overflow-hidden rounded-[2rem] bg-[#132330] p-4 text-[#e8f5fd] shadow-[0_24px_60px_-24px_#0b293a80] sm:p-6 xl:p-8">
    <div className="pointer-events-none absolute -right-24 -top-28 -z-10 h-80 w-80 rounded-full bg-[#75d1db] opacity-10 blur-[75px]"/>
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div><p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.18em] text-[#99dce8]"><ShieldCheck size={14}/> Diário privado • neste dispositivo</p>
      <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Acompanhamento visual</h2><p className="mt-1 text-sm text-[#a8c1d2]">Registros semanais, no seu ritmo.</p></div>
      <button disabled={!loaded||!account||busy} type="button" onClick={()=>openEditor("new")} className="flex min-h-12 items-center gap-2 rounded-2xl bg-[#bcf2ec] px-4 py-3 text-sm font-bold text-[#123740] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-100 disabled:opacity-50"><Plus size={18}/> Novo registro</button>
    </header>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(260px,.85fr)]">
      <div className="min-w-0 rounded-[1.6rem] bg-white/[.045] p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Posição da foto" className="flex gap-1 rounded-xl bg-black/20 p-1">
            {PHOTO_ANGLES.map(a=><button type="button" key={a.id} aria-pressed={angle===a.id} onClick={()=>{setAngle(a.id);const pair=comparablePair(rows,a.id);setBefore(pair[0]);setAfter(pair[1]);}} className={`rounded-lg px-3 py-2 text-xs font-semibold transition min-h-10 ${angle===a.id?"bg-[#b3e4ed] text-[#17343d]":"text-[#b0c7d6] hover:bg-white/10"}`}>{a.label}</button>)}
          </div>
          <div role="group" aria-label="Modo de visualização" className="flex gap-1 rounded-xl bg-black/20 p-1">
            <button type="button" aria-pressed={!original} onClick={()=>setOriginal(false)} className={`flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${!original?"bg-[#b3e4ed] text-[#17343d]":"text-[#b0c7d6]"}`}><ScanLine size={14}/> Silhueta</button>
            <button type="button" aria-pressed={original} onClick={()=>setOriginal(true)} className={`flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${original?"bg-[#b3e4ed] text-[#17343d]":"text-[#b0c7d6]"}`}><Eye size={14}/> Original</button>
          </div>
        </div>
        <div className="relative grid grid-cols-2 gap-2 sm:gap-4">
          <PhotoFrame key={(account??"none")+":a"} photo={earlier} original={original} title="Registro A"/>
          <PhotoFrame key={(account??"none")+":b"} photo={later} original={original} title="Registro B"/>
          <motion.span initial={false} animate={reduced?{}:{scale:[1,1.04,1]}} transition={{duration:2.5,repeat:2}} className="pointer-events-none absolute left-1/2 top-1/2 grid h-9 w-9 -translate-x-1/2 place-items-center rounded-full bg-[#caeee9] text-[#123a43] shadow-lg"><ArrowLeftRight size={17}/></motion.span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-4">
          <label className="min-w-0 text-xs text-[#adc4d3]">Data A
            <select value={before} onChange={e=>setBefore(e.target.value)} className="mt-1 w-full min-w-0 rounded-xl bg-[#203746] px-2 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-cyan-200"><option value="">Escolher data</option>{matching.map(r=><option key={r.id} value={r.id}>{dateLabel(r.date)}</option>)}</select>
          </label>
          <label className="min-w-0 text-xs text-[#adc4d3]">Data B
            <select value={after} onChange={e=>setAfter(e.target.value)} className="mt-1 w-full min-w-0 rounded-xl bg-[#203746] px-2 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-cyan-200"><option value="">Escolher data</option>{matching.map(r=><option key={r.id} value={r.id}>{dateLabel(r.date)}</option>)}</select>
          </label>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-[#a9bdcb]">Silhueta ilustrativa derivada da foto, sem textura; não mede músculos, gordura ou saúde.</p>
      </div>
      <aside className="min-w-0 rounded-[1.6rem] bg-white/[.045] p-4 sm:p-5">
        <div className="mb-5 flex items-center justify-between"><h3 className="flex items-center gap-2 text-base font-bold"><CalendarDays size={18} className="text-[#99dce8]"/> Linha do tempo</h3><span className="text-xs text-[#aec2cf]">{weeks.length} {weeks.length===1?"semana":"semanas"} • {rows.length} {rows.length===1?"registro":"registros"}</span></div>
        {!loaded?<p className="flex gap-2 py-8 text-sm text-[#9fb7c7]"><LoaderCircle className="animate-spin" size={16}/> Carregando registros…</p>:!weeks.length?<div className="rounded-2xl border border-dashed border-white/20 p-6 text-center"><ImageIcon className="mx-auto mb-3 text-[#8cb5c6]" size={30} strokeWidth={1.5}/><p className="text-sm font-semibold">Seu primeiro registro</p><p className="mt-1 text-xs leading-relaxed text-[#a9bdcb]">Adicione uma foto quando quiser acompanhar sua evolução.</p></div>:<div className="max-h-[610px] space-y-5 overflow-y-auto pr-1">
          {weeks.map(week=><div key={week.date}><div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#b9e3ec]"><span className="h-2.5 w-2.5 rounded-full bg-[#90d5df] shadow-[0_0_12px_#6ac5d4]"/> Semana de {dateLabel(week.date)}</div><div className="space-y-2 border-l border-white/10 pl-3">
            {week.photos.map(photo=><motion.article layout={!reduced} key={photo.id} className="rounded-2xl bg-[#203746] px-3 py-3">
              <button type="button" onClick={()=>{setAngle(photo.angle);setAfter(photo.id);setBefore(rows.find(r=>r.angle===photo.angle&&r.date<photo.date)?.id??"");}} className="flex w-full min-h-11 items-center justify-between gap-3 text-left">
                <span className="min-w-0"><span className="block text-sm font-semibold">{dateLabel(photo.date)}</span><span className="text-xs text-[#adc4d3]">{PHOTO_ANGLES.find(a=>a.id===photo.angle)?.label} · {photo.silhouette?"silhueta pronta":"original guardado"}</span></span><ChevronRight size={16} className="shrink-0 text-[#a1d0de]"/>
              </button>
              {photo.notes&&<p className="mt-1 whitespace-pre-wrap break-words text-xs text-[#c6d8e2]">{photo.notes}</p>}
              <div className="mt-3 flex gap-2">
                <IconButton label="Editar registro" onClick={()=>openEditor(photo)}><Pencil size={15}/></IconButton>
                {(original||photo.silhouette)&&<IconButton label={original?"Baixar original":"Baixar silhueta"} onClick={()=>download(photo)}><Download size={16}/></IconButton>}
                <IconButton label="Remover registro" onClick={()=>{setError("");setRemove(photo.id);}}><Trash2 size={15}/></IconButton>
              </div>
            </motion.article>)}
          </div></div>)}
        </div>}
        <div className="mt-5 flex items-start gap-2 rounded-2xl bg-[#0d202b] p-3 text-xs leading-relaxed text-[#b0c8d5]"><ShieldCheck size={17} className="shrink-0 text-[#a7e4dc]"/><span>Fotos e anotações ficam apenas nesta conta, navegador e endereço. Limpar os dados do navegador pode apagar os registros; faça uma cópia se quiser guardar.</span></div>
      </aside>
    </div>
    {message&&<p role="status" className="mt-4 rounded-xl bg-[#1d4146] px-4 py-3 text-sm text-[#d2f8e8]">{message}</p>}
    {error&&!editor&&!remove&&<p role="alert" className="mt-4 text-sm text-[#ffbfc6]">{error}</p>}
    <AnimatePresence key={account??"no-account"}>
      {editor&&<motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={closeEditor} className="fixed inset-0 z-[100] flex items-center justify-center bg-[#03121cd9] p-4 backdrop-blur-sm">
        <motion.div ref={editorDialog} role="dialog" aria-modal="true" aria-label={editor==="new"?"Novo acompanhamento":"Editar acompanhamento"} initial={reduced?false:{y:18,scale:.98}} animate={{y:0,scale:1}} onClick={e=>e.stopPropagation()} className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-[28px] border border-[#7291a541] bg-[#132734] p-5 text-[#e8f5fd] shadow-2xl sm:p-6">
          <div className="mb-5 flex items-center justify-between"><h3 className="text-xl font-bold">{editor==="new"?"Novo acompanhamento":"Editar acompanhamento"}</h3><button type="button" aria-label="Fechar registro" onClick={closeEditor} disabled={busy} className="grid min-h-11 min-w-11 place-items-center rounded-xl bg-white/10"><X size={18}/></button></div>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div>
              <div className="mb-2 grid aspect-[4/5] place-items-center overflow-hidden rounded-2xl bg-[#0d1d27]">
                {draftUrl?// eslint-disable-next-line @next/next/no-img-element
                  <img src={draftUrl} alt="Prévia da foto selecionada" className="h-full w-full object-contain"/>:<div className="text-center text-sm text-[#a8c1d2]"><Camera size={32} className="mx-auto mb-2" strokeWidth={1.4}/> Escolha uma foto</div>}
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif" className="hidden" onChange={e=>{onFile(e.target.files?.[0]);e.target.value="";}}/>
              <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e=>{onFile(e.target.files?.[0]);e.target.value="";}}/>
              <div className="grid grid-cols-2 gap-2">
                <button disabled={busy} type="button" onClick={()=>fileRef.current?.click()} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white/10 text-xs font-semibold"><ImageIcon size={15}/> Galeria</button>
                <button disabled={busy} type="button" onClick={()=>cameraRef.current?.click()} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white/10 text-xs font-semibold"><Camera size={15}/> Câmera</button>
              </div>
            </div>
            <div className="space-y-4">
              <label className="block text-xs font-semibold text-[#b8cdda]">Data<input type="date" value={draftDate} disabled={busy} onChange={e=>setDraftDate(e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl bg-[#203746] px-3 text-sm text-white focus:ring-2 focus:ring-cyan-200"/></label>
              <fieldset><legend className="mb-1 text-xs font-semibold text-[#b8cdda]">Posição</legend><div className="flex gap-1">{PHOTO_ANGLES.map(a=><button key={a.id} type="button" disabled={busy} aria-pressed={draftAngle===a.id} onClick={()=>setDraftAngle(a.id)} className={`min-h-11 flex-1 rounded-xl text-xs font-semibold ${draftAngle===a.id?"bg-[#bce7ec] text-[#173741]":"bg-white/10"}`}>{a.label}</button>)}</div></fieldset>
              <label className="block text-xs font-semibold text-[#b8cdda]">Anotações (opcional)<textarea value={draftNotes} disabled={busy} maxLength={600} onChange={e=>setDraftNotes(e.target.value)} placeholder="Como foi esta semana?" rows={3} className="mt-1 block w-full rounded-xl bg-[#203746] p-3 text-sm text-white placeholder:text-[#8eacbb] focus:ring-2 focus:ring-cyan-200"/></label>
              <p className="text-xs leading-relaxed text-[#aec6d3]">A imagem fica privada neste navegador. Para criar a silhueta, a análise acontece aqui, sem enviar a foto.</p>
            </div>
          </div>
          {error&&<p role="alert" className="mt-4 text-sm text-[#ffbfc6]">{error}</p>}
          <button type="button" disabled={busy||(!draftFile&&editor==="new")} onClick={save} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#bcf2ec] font-bold text-[#123740] disabled:opacity-50">{busy?<><LoaderCircle className="animate-spin" size={17}/> Processando aqui…</>:<>Salvar registro</>}</button>
        </motion.div>
      </motion.div>}
      {remove&&<motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-[110] grid place-items-center bg-[#03121cd9] p-4 backdrop-blur-sm" onClick={()=>!busy&&setRemove(null)}>
        <div ref={deleteDialog} role="alertdialog" aria-modal="true" aria-label="Confirmar remoção" onClick={e=>e.stopPropagation()} className="w-full max-w-sm rounded-[24px] bg-[#192e3d] p-5">
          <h3 className="text-lg font-bold">Remover este registro?</h3><p className="mt-2 text-sm text-[#bdd0db]">O original, a silhueta e as anotações escolhidas serão apagados deste dispositivo. Os demais registros ficam intactos.</p>
          {error&&<p role="alert" className="mt-2 text-sm text-[#ffbfc6]">{error}</p>}
          <div className="mt-5 flex gap-2"><button type="button" onClick={()=>setRemove(null)} disabled={busy} className="min-h-11 flex-1 rounded-xl bg-white/10 font-semibold">Cancelar</button><button type="button" onClick={confirmDelete} disabled={busy} className="min-h-11 flex-1 rounded-xl bg-[#dca3ac] font-bold text-[#3f1b27]">Remover</button></div>
        </div>
      </motion.div>}
    </AnimatePresence>
  </section>;
}
