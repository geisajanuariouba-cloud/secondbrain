"use client";
import {useEffect,useRef,useState} from "react";
import {Search,ArrowLeft,Plus,ChevronRight,ImageOff,LoaderCircle,Camera} from "lucide-react";
import {type CatalogBook,type PhotoMatch,fromCatalog,validISBN,exactISBNMatch,catalogRating,safePages} from "./book-photo-model";
import {coverThumbnail} from "./book-covers";
import {searchCatalog,canSearch,CATALOG_PAGE,normalizeQuery,enrichMatch,catalogFetch} from "./catalog-search";
import styles from "./book-catalog.module.css";
type Edition={key:string;title:string;covers?:number[];number_of_pages?:number;publish_date?:string;publishers?:string[];isbn_13?:string[];isbn_10?:string[];languages?:{key:string}[]};
const PAGE=CATALOG_PAGE;
const cover=(i?:number)=>i&&i>0?"https://covers.openlibrary.org/b/id/"+i+"-L.jpg?default=false":undefined;
function Cover({url}:{url?:string}){const [bad,setBad]=useState(false);useEffect(()=>setBad(false),[url]);return <span className={styles.cover}>{url&&!bad?<img src={coverThumbnail(url)} alt="" loading="eager" decoding="async" onError={()=>setBad(true)} onLoad={e=>{if(e.currentTarget.naturalWidth<20)setBad(true);}}/>:<ImageOff size={18}/>}</span>;}
function toEdition(e:Edition,w:CatalogBook):PhotoMatch{
 const isbn=[...(e.isbn_13??[]),...(e.isbn_10??[])].map(validISBN).find(Boolean)||undefined;
 const year=e.publish_date?.match(/\b\d{4}\b/)?.[0];
 return {...catalogRating(w),catalogSource:"Open Library",key:e.key,title:e.title||w.title,author:w.author_name?.join(", ")||"",pages:safePages(e.number_of_pages),coverUrl:cover(e.covers?.find(n=>n>0))??(isbn?"https://covers.openlibrary.org/b/isbn/"+isbn+"-L.jpg?default=false":undefined),genre:(w.subject||[]).slice(0,3),isbn,year:year?Number(year):undefined,publisher:e.publishers?.[0],catalogUrl:"https://openlibrary.org"+e.key,exactISBN:!!isbn};
}
export default function BookCatalog({initial,onAdd,onManual,embedded=false,onPhoto}:{initial:string;onAdd:(b:PhotoMatch)=>boolean;onManual:()=>void;embedded?:boolean;onPhoto?:()=>void}){
 const [q,setQ]=useState(initial),[query,setQuery]=useState(""),[docs,setDocs]=useState<CatalogBook[]>([]),[exact,setExact]=useState<PhotoMatch|null>(null),[work,setWork]=useState<CatalogBook|null>(null),[editions,setEditions]=useState<Edition[]>([]),[page,setPage]=useState(1),[total,setTotal]=useState(0),[edPage,setEdPage]=useState(0),[edTotal,setEdTotal]=useState(0),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[message,setMessage]=useState("");
 const req=useRef<AbortController|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const cancel=()=>{req.current?.abort();if(timer.current){clearTimeout(timer.current);timer.current=null;}};
 useEffect(()=>()=>cancel(),[]);
 async function search(value:string,n=1){
  if(!canSearch(value))return;cancel();const c=new AbortController();req.current=c;setBusy(true);setMessage("");setWork(null);setExact(null);setQuery(value);setPage(n);
  try{
    const isbn=validISBN(value);
    if(isbn){const r=await catalogFetch("https://openlibrary.org/api/books?bibkeys="+encodeURIComponent("ISBN:"+isbn)+"&jscmd=data&format=json",{signal:AbortSignal.any([c.signal,AbortSignal.timeout(15000)])}).catch(()=>null);if(r?.ok){const j=await r.json(),b=exactISBNMatch(j["ISBN:"+isbn]??{},isbn);if(b&&!c.signal.aborted){setDocs([]);setExact(b);setTotal(1);return;}}}
    const data=await searchCatalog(value,n,c.signal);if(c.signal.aborted)return;
    setDocs(data.docs);setTotal(data.total);if(!data.docs.length)setMessage("Nenhum livro encontrado. Tente outro título, autor ou ISBN.");
  }catch{if(!c.signal.aborted){setDocs([]);setMessage("Catálogo temporariamente indisponível. Tente novamente ou cadastre manualmente.");}}finally{if(req.current===c)setBusy(false);}
 }
 function typed(value:string){setQ(value);cancel();setWork(null);setExact(null);setMessage("");const plain=(str:string)=>str.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();const terms=plain(normalizeQuery(value)).split(/\s+/).filter(Boolean);setDocs(previous=>canSearch(value)?previous.filter(b=>terms.every(term=>plain(b.title+" "+(b.author_name??[]).join(" ")).includes(term))):[]);setTotal(0);setBusy(canSearch(value));if(canSearch(value)){timer.current=setTimeout(()=>void search(normalizeQuery(value)),1000);}else{setQuery("");}}
 useEffect(()=>{if(initial.trim())void search(initial);},[]);
 async function showEditions(b:CatalogBook,offset=0){
  cancel();setWork(b);setEdPage(offset);setEditions([]);setMessage("");const c=new AbortController();req.current=c;setBusy(true);
  try{const key=b.key.startsWith("/works/")?b.key:"/works/"+b.key;if(!/^\/works\/OL\d+W$/.test(key))throw Error();const r=await catalogFetch("https://openlibrary.org"+key+"/editions.json?limit="+PAGE+"&offset="+offset,{signal:AbortSignal.any([c.signal,AbortSignal.timeout(15000)])});if(!r.ok)throw Error();const j=await r.json();if(c.signal.aborted)return;
  let entries:Edition[]=Array.isArray(j.entries)?j.entries:[];
  const preferred=b.editions?.docs?.[0];
  if(offset===0&&preferred?.key&&/^\/books\/OL\d+M$/.test(preferred.key)&&!entries.some(e=>e.key===preferred.key)){
    try{const response=await catalogFetch("https://openlibrary.org"+preferred.key+".json",{signal:AbortSignal.any([c.signal,AbortSignal.timeout(15000)])});if(response.ok){const edition=await response.json();if(edition?.key===preferred.key)entries=[edition,...entries];}}catch{/* other editions remain available */}
  }
  if(c.signal.aborted)return;entries=entries.sort((a,b)=>Number(b.key===preferred?.key)-Number(a.key===preferred?.key)||Number(b.languages?.some(l=>l.key.endsWith("/por")))-Number(a.languages?.some(l=>l.key.endsWith("/por"))));
  setEditions(entries);setEdTotal(Number(j.size)||0);if(!entries.length)setMessage("Não encontrei as edições desta obra.");}catch{if(!c.signal.aborted)setMessage("Edições indisponíveis. Você ainda pode adicionar a obra com os dados gerais.");}finally{if(req.current===c)setBusy(false);}
 }
 async function add(b:PhotoMatch,workKey?:string){if(saving)return;if(!b.author){setMessage("Autor não informado pelo catálogo; cadastre manualmente para confirmar.");return;}cancel();const c=new AbortController();req.current=c;setSaving(true);try{const full=await enrichMatch(b,workKey,c.signal);if(!c.signal.aborted&&!onAdd(full))setMessage("Não foi possível salvar o livro.");}finally{setSaving(false);}}
 const entry=(b:PhotoMatch,detail:string,click:()=>void,plus=false)=> <button key={b.key} type="button" disabled={saving} className={styles.result} onClick={click}><Cover url={b.coverUrl}/><span className={styles.info}><strong>{b.title}</strong><small>{b.author||"Autor não informado"}</small><span className={styles.meta}>{detail}</span></span>{plus?<Plus size={17}/>:<ChevronRight size={17}/>}</button>;
 return <div className={styles.catalog}>
  <form className={styles.search} onSubmit={e=>{e.preventDefault();void search(q);}}><Search size={19}/><input autoFocus={!embedded} aria-label="Pesquisar no catálogo" placeholder="Título, autor ou ISBN" value={q} onChange={e=>typed(e.target.value)} autoComplete="off"/>{busy?<LoaderCircle size={17} className="animate-spin"/>:<button type="submit" aria-label="Pesquisar" disabled={!canSearch(q)}><Search size={17}/></button>}</form>
  {onPhoto&&<button type="button" className={styles.manual} onClick={onPhoto}><Camera size={16}/> Identificar por foto</button>}
  {work?<div className={styles.heading}><button type="button" className={styles.manual} onClick={()=>{cancel();setBusy(false);setWork(null);setMessage("");}}><ArrowLeft size={18}/> Voltar aos resultados</button><h3>{work.title}</h3><p>Escolha a edição correspondente ao seu livro.</p></div>:(!embedded||q.trim())&&<p className={styles.caption}>{query&&!busy?total.toLocaleString("pt-BR")+" resultados no catálogo internacional":"Digite o título ou autor para mostrar sugestões."}</p>}
  {(busy||saving)&&<div className={styles.caption} role="status">{saving?"Preparando dados do livro…":"Buscando livros…"}</div>}
  {message&&<p role="status" className={styles.caption}>{message}</p>}
  <div className={styles.results}>
  {exact&&entry(exact,"ISBN "+exact.isbn,()=>void add(exact),true)}
  {work?editions.map(e=>{const m=toEdition(e,work);return entry(m,[m.publisher,m.year,m.pages?m.pages+" pág.":undefined,e.languages?.[0]?.key.split("/").pop()].filter(Boolean).join(" · "),()=>void add(m,work.key),true);}):docs.map(b=>entry(fromCatalog(b),[b.first_publish_year,b.number_of_pages_median?"~"+b.number_of_pages_median+" pág.":undefined].filter(Boolean).join(" · "),()=>void showEditions(b)))}
  </div>
  {work?<><div className={styles.pages}>{edPage>0&&<button onClick={()=>void showEditions(work,Math.max(0,edPage-PAGE))}>Anterior</button>}{edPage+PAGE<edTotal&&<button onClick={()=>void showEditions(work,edPage+PAGE)}>Mais edições</button>}</div><button className={styles.manual} onClick={()=>void add(fromCatalog(work),work.key)}>Adicionar obra (edição não confirmada)</button></>:<div className={styles.pages}>{page>1&&<button onClick={()=>void search(query,page-1)}>Anterior</button>}{page*PAGE<total&&<button onClick={()=>void search(query,page+1)}>Mais resultados</button>}</div>}
  {(!embedded||q.trim())&&<button type="button" className={styles.manual} onClick={onManual}>Não encontrou? Cadastro manual</button>}
 </div>;
}
