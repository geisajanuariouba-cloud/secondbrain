"use client";
import {useEffect,useRef,useState} from "react";
import {Search,BookOpen,ArrowLeft,Plus,ChevronRight,ImageOff,LoaderCircle} from "lucide-react";
import {type CatalogBook,type PhotoMatch,exactISBNMatch,fromCatalog,validISBN,preferredBook} from "./book-photo-model";
type Edition={key:string;title:string;covers?:number[];number_of_pages?:number;publish_date?:string;publishers?:string[];isbn_13?:string[];isbn_10?:string[];languages?:{key:string}[]};
const PAGE=24;
const cover=(i?:number)=>i&&i>0?"https://covers.openlibrary.org/b/id/"+i+"-L.jpg?default=false":undefined;
function Cover({url}:{url?:string}){const [bad,setBad]=useState(false);useEffect(()=>setBad(false),[url]);return <span className="rl-catalog-cover">{url&&!bad?<img src={url} alt="Capa do livro" loading="lazy" onError={()=>setBad(true)} onLoad={e=>{if(e.currentTarget.naturalWidth<20)setBad(true);}}/>:<ImageOff size={24}/>}</span>;}
function toEdition(e:Edition,w:CatalogBook):PhotoMatch{
 const isbn=[...(e.isbn_13??[]),...(e.isbn_10??[])].map(validISBN).find(Boolean)||undefined;
 const year=e.publish_date?.match(/\b\d{4}\b/)?.[0];
 return {key:e.key,title:e.title||w.title,author:w.author_name?.join(", ")||"",pages:Number.isInteger(e.number_of_pages)&&Number(e.number_of_pages)>0?e.number_of_pages:undefined,coverUrl:cover(e.covers?.find(n=>n>0))??(isbn?"https://covers.openlibrary.org/b/isbn/"+isbn+"-L.jpg?default=false":undefined),genre:(w.subject||[]).slice(0,3),isbn,year:year?Number(year):undefined,publisher:e.publishers?.[0],catalogUrl:"https://openlibrary.org"+e.key,exactISBN:!!isbn};
}
export default function BookCatalog({initial,onAdd,onManual}:{initial:string;onAdd:(b:PhotoMatch)=>boolean;onManual:()=>void}){
 const [q,setQ]=useState(initial),[query,setQuery]=useState(""),[docs,setDocs]=useState<CatalogBook[]>([]),[exact,setExact]=useState<PhotoMatch|null>(null),[work,setWork]=useState<CatalogBook|null>(null),[editions,setEditions]=useState<Edition[]>([]),[page,setPage]=useState(1),[total,setTotal]=useState(0),[edPage,setEdPage]=useState(0),[edTotal,setEdTotal]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const req=useRef<AbortController|null>(null);
 useEffect(()=>()=>req.current?.abort(),[]);
 async function search(value:string,n=1){
  if(!value.trim())return;
  req.current?.abort();const c=new AbortController();req.current=c;setBusy(true);setMessage("");setWork(null);setExact(null);setQuery(value);setPage(n);setDocs([]);
  try{
    const isbn=validISBN(value);
    if(isbn){const r=await fetch("https://openlibrary.org/api/books?bibkeys="+encodeURIComponent("ISBN:"+isbn)+"&jscmd=data&format=json",{signal:c.signal});if(r.ok){const j=await r.json(),b=exactISBNMatch(j["ISBN:"+isbn]??{},isbn);if(b&&!c.signal.aborted){setExact(b);setTotal(1);return;}}}
    const p=new URLSearchParams({[isbn?"isbn":"q"]:isbn||value.trim(),page:String(n),limit:String(PAGE),lang:"pt",fields:"key,title,author_name,cover_i,first_publish_year,number_of_pages_median,edition_count,subject,editions,editions.key,editions.title,editions.cover_i,editions.language"});
    const r=await fetch("https://openlibrary.org/search.json?"+p,{signal:c.signal});if(!r.ok)throw Error();const j=await r.json();if(c.signal.aborted)return;
    setDocs(Array.isArray(j.docs)?j.docs.filter((b:CatalogBook)=>b.title&&b.key).map(preferredBook):[]);setTotal(j.numFound??j.num_found??0);if(!j.docs?.length)setMessage("Nenhum livro encontrado. Tente outro título, autor ou ISBN.");
  }catch{if(!c.signal.aborted)setMessage("Catálogo temporariamente indisponível. Tente de novo ou cadastre manualmente.");}finally{if(req.current===c)setBusy(false);}
 }
 useEffect(()=>{if(initial.trim())void search(initial);/* initial user-initiated query */},[]);
 async function showEditions(b:CatalogBook,offset=0){
  setWork(b);setEdPage(offset);setEditions([]);setMessage("");req.current?.abort();const c=new AbortController();req.current=c;setBusy(true);
  try{const key=b.key.startsWith("/works/")?b.key:"/works/"+b.key;if(!/^\/works\/OL\d+W$/.test(key))throw Error();const r=await fetch("https://openlibrary.org"+key+"/editions.json?limit=24&offset="+offset,{signal:c.signal});if(!r.ok)throw Error();const j=await r.json();if(c.signal.aborted)return;
  let entries:Edition[]=Array.isArray(j.entries)?j.entries:[];
  const preferred=b.editions?.docs?.[0];
  if(offset===0&&preferred?.key&&/^\/books\/OL\d+M$/.test(preferred.key)&&!entries.some(e=>e.key===preferred.key)){
    try{const response=await fetch("https://openlibrary.org"+preferred.key+".json",{signal:c.signal});if(response.ok){const edition=await response.json();if(edition?.key===preferred.key)entries=[edition,...entries];}}catch{/* other editions remain available */}
  }
  if(c.signal.aborted)return;entries=entries.sort((a,b)=>Number(b.key===preferred?.key)-Number(a.key===preferred?.key)||Number(b.languages?.some(l=>l.key.endsWith("/por")))-Number(a.languages?.some(l=>l.key.endsWith("/por"))));
  setEditions(entries);setEdTotal(Number(j.size)||0);if(!j.entries?.length)setMessage("Não encontrei as edições desta obra.");}catch{if(!c.signal.aborted)setMessage("Edições indisponíveis. Você ainda pode adicionar a obra com os dados gerais.");}finally{if(req.current===c)setBusy(false);}
 }
 function add(b:PhotoMatch){if(!b.author){setMessage("Autor não informado pelo catálogo; cadastre manualmente para confirmar.");return;}if(!onAdd(b))setMessage("Não foi possível salvar o livro.");}
 return <div className="rl-catalog-experience">
  <form className="rl-catalog-search" onSubmit={e=>{e.preventDefault();void search(q);}}><div className="rl-search"><Search size={20}/><input autoFocus aria-label="Pesquisar no catálogo" placeholder="Título, autor ou ISBN" value={q} onChange={e=>setQ(e.target.value)}/></div><button className="rl-primary" disabled={busy||!q.trim()}>Pesquisar</button></form>
  {work?<div className="rl-catalog-edition-head"><button className="rl-text-button" onClick={()=>{req.current?.abort();setBusy(false);setWork(null);setMessage("");}}><ArrowLeft size={18}/> Voltar aos resultados</button><h3>{work.title}</h3><p className="rl-muted">Escolha a edição e a capa correspondente ao seu livro.</p></div>:<p className="rl-muted rl-small">{query&&!busy?total.toLocaleString("pt-BR")+" resultados no catálogo internacional":"Encontre livros de vários idiomas, sem restringir o catálogo ao Brasil."}</p>}
  {busy&&<div className="rl-scan-status" role="status"><LoaderCircle className="animate-spin" size={20}/> Buscando livros e capas originais…</div>}
  {message&&<p role="status" className="rl-muted">{message}</p>}
  {exact&&<button className="rl-catalog-card exact" onClick={()=>add(exact)}><Cover url={exact.coverUrl}/><b>{exact.title}</b><small>{exact.author} · ISBN {exact.isbn}</small><span>Adicionar à estante <Plus size={17}/></span></button>}
  {work?<><div className="rl-catalog-cards">{editions.map(e=>{const m=toEdition(e,work);return <button key={e.key} className="rl-catalog-card" onClick={()=>add(m)}><Cover url={m.coverUrl}/><b>{m.title}</b><small>{[m.publisher,m.year,m.pages?m.pages+" pág.":undefined,e.languages?.[0]?.key.split("/").pop()].filter(Boolean).join(" · ")}</small><span>Adicionar edição <Plus size={15}/></span></button>;})}</div><div className="rl-row rl-catalog-pages">{edPage>0&&<button className="rl-chip" onClick={()=>void showEditions(work,Math.max(0,edPage-PAGE))}>Anterior</button>}{edPage+PAGE<edTotal&&<button className="rl-chip" onClick={()=>void showEditions(work,edPage+PAGE)}>Mais edições</button>}</div><button className="rl-secondary full" onClick={()=>add(fromCatalog(work))}>Adicionar obra (edição não confirmada)</button></>:<><div className="rl-catalog-cards">{docs.map(b=><button key={b.key} className="rl-catalog-card" onClick={()=>void showEditions(b)}><Cover url={cover(b.cover_i)}/><b>{b.title}</b><small>{b.author_name?.join(", ")||"Autor não informado"}{b.first_publish_year?" · "+b.first_publish_year:""}</small><span>Ver edições <ChevronRight size={16}/></span></button>)}</div><div className="rl-row rl-catalog-pages">{page>1&&<button className="rl-chip" onClick={()=>void search(query,page-1)}>Anterior</button>}{page*PAGE<total&&<button className="rl-chip" onClick={()=>void search(query,page+1)}>Mais resultados</button>}</div></>}
  <button className="rl-text-button" onClick={onManual}>Não encontrou? Cadastro manual</button>
 </div>;
}
