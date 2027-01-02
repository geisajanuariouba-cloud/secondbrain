"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,BookOpen,Lightbulb,NotebookPen,PenLine,Star,Plus,Search,ChevronRight} from "lucide-react";
import BookStudio,{BookCarousel} from "../escrita/book-studio";
import {prepareImage} from "../escrita/image-editor";
import {activeBookPages,pageKey,type ScrapData,type ScrapDay} from "../escrita/book-model";
import {type WritingBook,type WritingEntry} from "../escrita/model";
import {dayKey,bookStatus,type Book,type Insight,type Word} from "./reading-model";
import "../escrita/writing.css";
import "./reading-insight-studio.css";
type Section="insights"|"summary"|"review";
const sections=[{id:"insights",title:"Insights",sub:"As ideias que ficaram",icon:Lightbulb,tone:"blue"},{id:"summary",title:"Resumo",sub:"O essencial, com suas palavras",icon:NotebookPen,tone:"sage"},{id:"review",title:"Resenha crítica",sub:"Sua reflexão e avaliação",icon:PenLine,tone:"sand"}] as const;
const notebookId=(id:string,section:Section)=>"reading-"+encodeURIComponent(id)+"-"+section;
type Props={words?:Word[];onOpenWord?:(w:Word)=>void;onNewWord?:(bookId:string)=>void;initialBookId?:string;books:Book[];insights:Insight[];scrap:ScrapData;onSaveScrap:(next:ScrapData)=>boolean;onRate:(id:string,rating:number|undefined)=>boolean|void;onOpenInsight:(n:Insight)=>void;onNewInsight:(id:string)=>void;demo:boolean};
function validDate(date:string){return /^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date));}
function entryFor(n:Insight):WritingEntry|null{const date=typeof n.date==="string"?n.date.slice(0,10):"";if(!validDate(date))return null;return{id:n.id,date,text:[n.title,n.body,n.page!==undefined?"Página "+n.page:""].filter(Boolean).join("\n")};}
export default function ReadingInsightStudio({initialBookId,books,insights,scrap,onSaveScrap,onRate,onOpenInsight,onNewInsight,words=[],onOpenWord,onNewWord,demo}:Props){
 const [query,setQuery]=useState(""),[bookId,setBookId]=useState<string|null>(initialBookId??null),[open,setOpen]=useState<Section|null>(null);
 const dialogRef=useRef<HTMLDialogElement>(null),dismiss=useRef<(()=>void)|null>(null),live=useRef(scrap);live.current=scrap;
 const book=books.find(b=>b.id===bookId),finished=!!book&&bookStatus(book.status)==="Concluído";
 const notes=insights.filter(n=>n.bookId===bookId);
 const legacy=notes.map(entryFor).filter((n):n is WritingEntry=>!!n);
 const today=dayKey();
 const options=useMemo(()=>books.filter(b=>(b.title+" "+b.author).toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"))).map(b=>({id:b.id,name:b.title,subtitle:b.author,tone:"blue",entries:[],dated:true})),[books,query]);
 const legacyDates=(id:string)=>insights.filter(n=>n.bookId===id).map(entryFor).filter((n):n is WritingEntry=>!!n).map(n=>n.date);
 const count=(section:Section,id:string)=>activeBookPages(notebookId(id,section),section==="insights",scrap,section==="insights"?legacyDates(id):[]).length;
 const unassigned=insights.filter(n=>!books.some(b=>b.id===n.bookId));
 const section=sections.find(s=>s.id===open);
 const writtenInsights=book?Object.entries(scrap).filter(([k,v])=>k.startsWith(notebookId(book.id,"insights")+":")&&!v.deletedAt&&((v.note??"").trim()||v.items?.some(i=>i.kind==="text"||i.kind==="paper"))):[];
 const activeBook:WritingBook|null=book&&section?{id:notebookId(book.id,section.id),name:section.title,subtitle:book.title,tone:section.tone,entries:[],dated:section.id==="insights"}:null;
 useEffect(()=>{if(!open)return;const d=dialogRef.current;d?.showModal();return()=>{if(d?.open)d.close();};},[open]);
 function savePage(date:string,value:ScrapDay){if(!activeBook)return false;const next={...live.current,[pageKey(activeBook.id,date)]:value};if(!onSaveScrap(next))return false;live.current=next;return true;}
 const leave=()=>dismiss.current?.();
 function wordList(list:Word[]){return list.length?<div className="ris-legacy-list">{list.map(w=><button key={w.id} type="button" onClick={()=>onOpenWord?.(w)}><BookOpen size={18}/><span><b>{w.word}</b><small>{w.meaning||w.translation||"Palavra guardada"}</small></span><ChevronRight size={15}/></button>)}</div>:<p className="ris-muted">Nenhuma palavra guardada.</p>}
 function openSection(s:Section){setOpen(s);}
 function noteList(list:Insight[]){return list.length?<div className="ris-legacy-list">{list.map(n=><button type="button" key={n.id} onClick={()=>onOpenInsight(n)}><Lightbulb size={19}/><span><b>{n.title||"Insight"}</b><small>{n.body||n.date?.slice(0,10)||"Anotação"}</small></span><ChevronRight size={15}/></button>)}</div>:<p className="ris-muted">Nenhum insight registrado até agora.</p>}
 return <div className="ris-root">
  {!book?<div className="ris-library">
    <div className="ris-intro"><div><span className="ris-eyebrow">CADERNOS DE LEITURA</span><h2>O que cada livro deixou</h2><p>Abra um livro para guardar insights, resumir e refletir sobre a leitura.</p></div><div className="ris-search"><Search size={19}/><input aria-label="Pesquisar livros dos insights" placeholder="Título ou autor" value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
    {options.length?<div className="wr-root ris-carousel"><BookCarousel books={options} initial={options[0].id} onSelect={setBookId} onNew={()=>{}} count={id=>count("insights",id)+count("summary",id)+count("review",id)}/></div>:<div className="ris-empty"><BookOpen size={34}/><p>{query?"Nenhum livro corresponde à pesquisa.":"Seus livros aparecerão aqui quando forem adicionados na estante."}</p></div>}
    {!!unassigned.length&&<section className="ris-notes"><h3>Anotações sem livro nesta estante</h3>{noteList(unassigned)}</section>}{!!words.filter(w=>!books.some(b=>b.id===w.bookId)).length&&<section className="ris-notes"><h3>Vocabulário sem livro nesta estante</h3>{wordList(words.filter(w=>!books.some(b=>b.id===w.bookId)))}</section>}
  </div>:<div className="ris-book-view">
    <button className="ris-back" type="button" onClick={()=>setBookId(null)}><ArrowLeft size={18}/> Todos os livros</button>
    <header><div>{book.coverUrl&&<img className="ris-book-thumb" src={book.coverUrl} alt="Capa do livro" loading="eager" onError={e=>e.currentTarget.style.display="none"}/>}<div><span className="ris-eyebrow">MEU CADERNO DE LEITURA</span><h2>{book.title}</h2><p>{book.author}</p></div></div><span className="ris-status">{bookStatus(book.status)}</span></header>
    <div className="ris-sections">{sections.map(s=><button className={"ris-section wr-tone-"+s.tone} key={s.id} onClick={()=>openSection(s.id)} type="button"><span className="ris-section-cover"><s.icon size={29}/><b>{s.title}</b><small>{count(s.id,book.id)} {count(s.id,book.id)===1?"página":"páginas"}</small></span><span><strong>{s.title}</strong><small>{s.id==="review"&&finished&&book.rating?("Minha nota: "+book.rating.toLocaleString("pt-BR")+" / 5"):s.sub}</small></span><ChevronRight size={16}/></button>)}</div>

    <section className="ris-notes"><div className="ris-notes-head"><div><h3>Insights já registrados</h3><p>Suas anotações e anexos anteriores, preservados no livro.</p></div><button className="ris-back" type="button" onClick={()=>onNewInsight(book.id)}><Plus size={18}/> Anotar insight</button></div>{noteList(notes)}</section>{onNewWord&&<section className="ris-notes"><div className="ris-notes-head"><div><h3>Vocabulário do livro</h3><p>Palavras guardadas durante a leitura.</p></div><button className="ris-back" type="button" onClick={()=>onNewWord(book.id)}><Plus size={18}/> Nova palavra</button></div>{wordList(words.filter(w=>w.bookId===book.id))}</section>}
  </div>}
  {activeBook&&open&&<dialog ref={dialogRef} className="wr-dialog wr-wide bs-dialog ris-dialog" aria-label={activeBook.name+" — "+book?.title} onCancel={e=>{e.preventDefault();leave();}} onClick={e=>{if(e.target===dialogRef.current)leave();}}><section className="wr-dialog-inner">{open==="review"&&book&&<section className="ris-rating"><div><Star size={20}/><div><h3>Minha nota da resenha</h3><p>{finished?"Avaliação pessoal do livro, salva na sua estante.":"Disponível depois de concluir a leitura."}</p></div></div>{finished?<select aria-label="Minha nota da resenha" value={typeof book.rating==="number"&&book.rating>0?String(book.rating):""} onChange={e=>onRate(book.id,e.target.value?Number(e.target.value):undefined)}><option value="">Sem avaliação</option>{Array.from({length:10},(_,i)=>(i+1)/2).map(n=><option key={n} value={n}>{n.toLocaleString("pt-BR")} / 5</option>)}</select>:<span className="ris-muted">Sem avaliação</span>}</section>}{open!=="insights"&&<details className="ris-consult"><summary>Consultar insights deste livro ({notes.length+writtenInsights.length})</summary><div>{notes.map(n=><article key={n.id}><b>{n.title||"Insight"}</b><p>{n.body}</p></article>)}{writtenInsights.map(([k,v])=><article key={k}><b>{k.split(":").at(-1)}</b><p>{v.note}</p>{v.items?.filter(i=>i.kind==="text"||i.kind==="paper").map(i=><p key={i.id}>{i.value}</p>)}</article>)}{!notes.length&&!writtenInsights.length&&<p>Nenhuma anotação neste livro ainda.</p>}</div></details>}<BookStudio key={activeBook.id} dismissRef={dismiss} book={activeBook} today={today} entries={open==="insights"?legacy:[]} data={scrap} energy={{}} save={savePage} close={()=>setOpen(null)} compress={prepareImage} demo={demo}/></section></dialog>}
 </div>;
}
