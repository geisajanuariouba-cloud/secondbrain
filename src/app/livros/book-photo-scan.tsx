"use client";

import {useEffect,useRef,useState} from "react";
import {Camera,ImagePlus,ScanLine,BookOpen,Check,RefreshCw,LoaderCircle} from "lucide-react";
import {readBookImage} from "./book-photo-ocr";
import {type CatalogBook,type PhotoMatch,exactISBNMatch,fromCatalog,photoQueries,rankedBooks,confidentMatch} from "./book-photo-model";

import {catalogFetch,enrichMatch} from "./catalog-search";
import {coverThumbnail} from "./book-covers";

async function request(url:string,signal:AbortSignal) {
  const response=await catalogFetch(url,{signal});
  if(!response.ok)throw new Error("Não foi possível consultar o catálogo agora.");
  return response.json();
}

export default function BookPhotoScan({onAdd,onManual}:{onAdd:(match:PhotoMatch)=>boolean;onManual:()=>void}) {
  const [stage,setStage]=useState<"choose"|"reading"|"results"|"failed">("choose");
  const [status,setStatus]=useState(""),[matches,setMatches]=useState<PhotoMatch[]>([]),[preview,setPreview]=useState("");
  const [camera,setCamera]=useState(false);
  const stream=useRef<MediaStream|null>(null),video=useRef<HTMLVideoElement|null>(null),input=useRef<HTMLInputElement|null>(null);
  const controller=useRef<AbortController|null>(null),previewRef=useRef(""),mounted=useRef(true);
  const run=useRef(0);
  function stopCamera() {stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;setCamera(false);}
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;run.current++;controller.current?.abort();stream.current?.getTracks().forEach(t=>t.stop());if(previewRef.current)URL.revokeObjectURL(previewRef.current);};},[]);
  useEffect(()=>{if(camera&&video.current&&stream.current){video.current.srcObject=stream.current;void video.current.play().catch(()=>undefined);}},[camera]);
  function clearPreview(){if(previewRef.current)URL.revokeObjectURL(previewRef.current);previewRef.current="";setPreview("");}
  async function openCamera(){
    if(!navigator.mediaDevices?.getUserMedia){input.current?.click();return;}
    const id=++run.current;
    try{
      const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}},audio:false});
      if(!mounted.current||run.current!==id){s.getTracks().forEach(t=>t.stop());return;}
      stream.current=s;setStatus("");setCamera(true);
    }catch{if(mounted.current&&run.current===id)setStatus("Câmera indisponível ou sem permissão. Envie uma foto da capa.");}
  }
  async function capture(){
    const v=video.current;if(!v||!v.videoWidth)return;
    const c=document.createElement("canvas");c.width=v.videoWidth;c.height=v.videoHeight;
    c.getContext("2d")?.drawImage(v,0,0);
    c.toBlob(b=>{if(b&&mounted.current)void processPhoto(new File([b],"capa.jpg",{type:"image/jpeg"}));},"image/jpeg",.85);
  }
  function reset(){
    run.current++;controller.current?.abort();controller.current=null;stopCamera();clearPreview();setMatches([]);setStatus("");setStage("choose");
  }
  async function processPhoto(file:File){
    const id=++run.current;controller.current?.abort();const ctrl=new AbortController();controller.current=ctrl;stopCamera();clearPreview();
    if(!file.type.startsWith("image/")||file.size>30*1024*1024){setStatus("Escolha uma imagem de até 30 MB.");setStage("failed");return;}
    const url=URL.createObjectURL(file);previewRef.current=url;setPreview(url);setMatches([]);setStage("reading");setStatus("Identificando a capa…");
    const active=()=>mounted.current&&run.current===id&&!ctrl.signal.aborted;
    const timer=window.setTimeout(()=>{ctrl.abort();if(mounted.current&&run.current===id){setStage("failed");setStatus("A identificação demorou demais. Tente novamente.");}},100000);
    try{
      const read=await readBookImage(file,m=>{if(active())setStatus(m);},ctrl.signal);
      if(!active())return;
      setStatus("Consultando título, autor e edição…");
      if(read.isbn) {
        // A valid number found on the actual photo identifies a precise edition.
        const data=await request("https://openlibrary.org/api/books?bibkeys="+encodeURIComponent("ISBN:"+read.isbn)+"&jscmd=data&format=json",ctrl.signal);
        if(!active())return;
        const exact=exactISBNMatch(data?.["ISBN:"+read.isbn]??{},read.isbn);
        if(exact){if(!onAdd(exact)){setStatus("Livro identificado, mas não foi possível salvá-lo.");setStage("failed");}return;}
      }
      const queries=photoQueries(read.text);
      if(!queries.length){setStatus("Não consegui ler título ou ISBN. Fotografe a frente do livro ou o código de barras com mais luz.");setStage("failed");return;}
      const found:CatalogBook[]=[];
      for(let i=0;i<queries.length;i++){
        if(!active())return;
        const p=new URLSearchParams({q:queries[i],lang:"pt",limit:"10",fields:"key,title,author_name,cover_i,number_of_pages_median,first_publish_year,subject,ratings_average,ratings_count,edition_count,editions,editions.key,editions.title,editions.cover_i,editions.language"});
        const data=await request("https://openlibrary.org/search.json?"+p,ctrl.signal);
        if(!active())return;
        if(Array.isArray(data?.docs))found.push(...data.docs);
        if(i>=1&&confidentMatch(rankedBooks(found,read.text)))break;
      }
      const ranked=rankedBooks(found,read.text);

      if(!ranked.length){setStage("failed");setStatus("Nenhum livro identificado com segurança. Tente outra foto ou cadastre manualmente.");return;}
      const auto=confidentMatch(ranked);
      // A high confidence title+author match is a work, not an exact printed edition.
      if(auto){if(!onAdd(fromCatalog(auto))){setStatus("Livro identificado, mas não foi possível salvá-lo.");setStage("failed");}return;}
      const results=ranked.filter(r=>r.title>=.45).map(r=>fromCatalog(r.book));
      if(!results.length){setStage("failed");setStatus("Os resultados não combinaram com a capa com segurança. Tente outra foto.");return;}
      setMatches(results);setStage("results");setStatus("Qual é o seu livro? Confira título, autor e edição.");
    }catch(e){
      if(mounted.current&&run.current===id){
        setStage("failed");
        setStatus(ctrl.signal.aborted?"A identificação demorou demais. Tente novamente.":(e instanceof Error&&e.message.startsWith("Não foi possível consultar")?e.message:"Não consegui processar esta foto. Tente uma imagem mais nítida em JPG ou PNG."));
      }
    }finally{clearTimeout(timer);if(controller.current===ctrl)controller.current=null;}
  }
  return <div className="rl-photo-scan">
    <p className="rl-muted rl-small">Fotografe a capa ou o código ISBN. A foto é lida no seu dispositivo; só o texto necessário é consultado no catálogo Open Library.</p>
    <input ref={input} type="file" accept="image/*" hidden aria-label="Enviar foto da capa" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value="";if(f)void processPhoto(f);}} />
    {camera?<div className="rl-scan-camera"><video ref={video} autoPlay muted playsInline aria-label="Prévia da câmera"/><div className="rl-row"><button className="rl-primary" type="button" onClick={capture}><Camera size={18}/> Capturar foto</button><button className="rl-secondary" type="button" onClick={stopCamera}>Fechar câmera</button></div></div>:null}
    {!camera&&stage==="choose"&&<div className="rl-photo-options">
      <button className="rl-photo-choice" onClick={()=>void openCamera()} type="button"><span><Camera size={30}/></span><b>Tirar foto</b><small>Use a câmera</small></button>
      <button className="rl-photo-choice" onClick={()=>input.current?.click()} type="button"><span><ImagePlus size={30}/></span><b>Enviar foto</b><small>Escolha da galeria</small></button>
    </div>}
    {preview&&stage!=="choose"&&<div className={"rl-photo-preview "+(stage==="reading"?"scanning":"")}><img src={preview} alt="Foto selecionada para leitura do livro"/>{stage==="reading"&&<i aria-hidden="true"/>}</div>}
    {status&&<div role="status" className="rl-scan-status">{stage==="reading"?<LoaderCircle size={20} className="animate-spin"/>:stage==="results"?<Check size={20}/>:<ScanLine size={20}/>}<span>{status}</span></div>}
    {stage==="results"&&<div className="rl-photo-results">{matches.map(b=><button key={b.key} type="button" className="rl-photo-result" onClick={()=>{if(!onAdd(b))setStatus("Não foi possível salvar este livro. Seus registros foram preservados.");}}>{b.coverUrl?<img src={coverThumbnail(b.coverUrl)} alt="" loading="lazy"/>:<span className="rl-photo-placeholder"><BookOpen size={23}/></span>}<span><b>{b.title}</b><small>{b.author}</small>{b.pages&&<small>{b.pagesEstimated?"Aprox. ":""}{b.pages} páginas{b.year?" · "+b.year:""}</small>}</span><Check size={20}/></button>)}</div>}
    {stage==="reading"&&<button className="rl-secondary full" type="button" onClick={reset}>Cancelar leitura</button>}
    {(stage==="failed"||stage==="results")&&<button type="button" className="rl-secondary full" onClick={reset}><RefreshCw size={17}/> Tentar outra foto</button>}
    {stage!=="reading"&&<button type="button" className="rl-text-button" onClick={onManual}>Cadastrar manualmente</button>}
  </div>;
}
