'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, Grip, ImagePlus, PenLine, X, ExternalLink } from 'lucide-react';
import type { VisionCard } from './model';
import './vision-board.css';

const landscape = [
  [0,0,35,55,-2.0],[32,-1,35,46,1.4],[65,0,35,61,-1.5],
  [-1,51,35,49,1.3],[31,42,37,58,-1.7],[65,58,36,43,1.5],
];
const portrait = [
  [0,0,54,40,-2.0],[51,0,49,31,1.5],[48,29,52,37,-1.3],
  [-1,37,51,35,1.8],[0,69,52,32,-1.3],[48,64,53,37,1.1],
];
function tile(count:number,i:number,mobile=false){
  if(count===1)return [0,0,100,100,0];
  if(count===6)return (mobile?portrait:landscape)[i];
  const cols=mobile?Math.min(2,count):Math.min(count,count<=4?2:count<=12?3:4);
  const rows=Math.ceil(count/cols);const row=Math.floor(i/cols);const remaining=Math.min(cols,count-row*cols);const col=i%cols;
  const weights=Array.from({length:remaining},(_,n)=>[1.18,.83,1.04,.92][(n+row)%4]);const sum=weights.reduce((a,b)=>a+b,0);const x=weights.slice(0,col).reduce((a,b)=>a+b,0)/sum*100;const w=weights[col]/sum*100;
  const rowWeights=Array.from({length:rows},(_,r)=>r%2===0?1.1:.9);const rowSum=rowWeights.reduce((a,b)=>a+b,0);const y=rowWeights.slice(0,row).reduce((a,b)=>a+b,0)/rowSum*100;const h=rowWeights[row]/rowSum*100;const rotations=[-1.8,1.3,-1.4,1.6,0.7,-.9];
  return [x,y,w+(col<remaining-1?1.8:0),h+(row<rows-1?1.8:0),rotations[i%rotations.length]];
}
function tileStyle(n:number,i:number):CSSProperties{const a=tile(n,i),b=tile(n,i,true);return {'--x':`${a[0]}%`,'--y':`${a[1]}%`,'--w':`${a[2]}%`,'--h':`${a[3]}%`,'--r':`${a[4]}deg`,'--mx':`${b[0]}%`,'--my':`${b[1]}%`,'--mw':`${b[2]}%`,'--mh':`${b[3]}%`,'--mr':`${b[4]}deg`,'--layer':i+1} as CSSProperties;}

export default function VisionBoard({cards,year,demo,onAdd,onEdit,onMove}:{cards:VisionCard[];year:number;demo:boolean;onAdd:()=>void;onEdit:(card:VisionCard)=>void;onMove:(from:number,to:number)=>void}){
  const [arranging,setArranging]=useState(false);const [picked,setPicked]=useState<string|null>(null);const drag=useRef<number|null>(null);const source=useRef<HTMLButtonElement|null>(null);const closeRef=useRef<HTMLButtonElement>(null);const dialogRef=useRef<HTMLDivElement>(null);const reduce=useReducedMotion();const card=cards.find(c=>c.id===picked);const [mounted,setMounted]=useState(false);
  useEffect(()=>{setMounted(true)},[]);
  useEffect(()=>{if(!card)return;const before=document.body.style.overflow;document.body.style.overflow='hidden';const t=setTimeout(()=>closeRef.current?.focus(),reduce?0:180);function key(e:KeyboardEvent){if(e.key==='Escape'){e.preventDefault();setPicked(null)}if(e.key==='Tab'){const controls=dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href]');if(!controls?.length)return;const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}}document.addEventListener('keydown',key);return()=>{clearTimeout(t);document.body.style.overflow=before;document.removeEventListener('keydown',key);if(source.current?.isConnected)source.current.focus({preventScroll:true})}},[card,reduce]);
  const transition=reduce?{duration:0}:{type:'spring' as const,stiffness:235,damping:30,mass:.9};
  return <LayoutGroup id={`vision-${year}-${demo?'example':'real'}`}><div className="vb-board-wrap"><div className="vb-tools"><span>{cards.length===0?'Seu quadro começa aqui':`${cards.length} ${cards.length===1?'sonho':'sonhos'} no quadro`}</span>{cards.length>1&&<button onClick={()=>setArranging(a=>!a)} aria-pressed={arranging}>{arranging?<Check size={16}/>:<Grip size={16}/>} {arranging?'Concluir organização':'Organizar colagem'}</button>}</div>
    <div className={`vb-frame ${arranging?'vb-arranging':''}`}><div className="vb-frame-mat"><div className={`vb-canvas ${cards.length?'':'vb-empty'}`} aria-label={`Quadro de colagens ${year}`}>
      {cards.length?cards.map((c,i)=><motion.article className={`vb-cut vb-cut-${i%6} ${picked===c.id?'vb-picked':''}`} key={c.id} style={tileStyle(cards.length,i)} layout={!reduce} transition={transition} draggable={arranging} onDragStartCapture={e=>{if(!arranging)return;drag.current=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',c.id)}} onDragEndCapture={()=>{drag.current=null}} onDragOver={e=>{if(arranging)e.preventDefault()}} onDrop={e=>{if(!arranging)return;e.preventDefault();if(drag.current!==null)onMove(drag.current,i);drag.current=null}}>
        <motion.button className="vb-cut-button" aria-label={`Ver ${c.title}`} whileTap={reduce?{}:{scale:.955}} whileHover={reduce||arranging?{}:{scale:1.035,y:-3}} onClick={e=>{if(arranging)return;source.current=e.currentTarget;setPicked(c.id)}}><motion.img layoutId={`photo-${c.id}`} transition={transition} src={c.image} alt={c.title} referrerPolicy="no-referrer" draggable={false}/><span className="vb-photo-shade" aria-hidden/><span className="vb-photo-caption">{c.title}</span></motion.button>
        {arranging&&<div className="vb-cut-tools"><button aria-label={`Mover ${c.title} para trás`} onClick={()=>onMove(i,i-1)} disabled={i===0}><ArrowLeft size={17}/></button><button aria-label={`Editar ${c.title}`} onClick={()=>onEdit(c)}><PenLine size={15}/></button><button aria-label={`Mover ${c.title} para frente`} onClick={()=>onMove(i,i+1)} disabled={i===cards.length-1}><ArrowRight size={17}/></button></div>}
      </motion.article>):<button className="vb-empty-button" onClick={onAdd}><div className="vb-empty-papers"><i/><i/><ImagePlus size={37}/></div><strong>O que você quer viver em {year}?</strong><span>Cole a sua primeira inspiração.</span><b>Adicionar imagem</b></button>}
    </div></div></div><p className="vb-hint">{arranging?'Arraste as imagens ou use as setas para mudar a composição.':'Toque em qualquer imagem para descobrir seu significado.'}</p></div>
    {mounted&&createPortal(<AnimatePresence>{card&&<motion.div className="vb-lightbox" key={card.id} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduce?0:.24}} onClick={()=>setPicked(null)}><motion.div ref={dialogRef} role="dialog" aria-modal="true" aria-label={card.title} className="vb-detail" initial={reduce?{}:{scale:.93,y:17}} animate={{scale:1,y:0}} exit={reduce?{}:{scale:.96,y:10}} transition={transition} onClick={e=>e.stopPropagation()}><button ref={closeRef} className="vb-close" aria-label="Fechar significado" onClick={()=>setPicked(null)}><X size={24}/></button><div className="vb-detail-photo"><motion.img layoutId={`photo-${card.id}`} src={card.image} alt={card.title} transition={transition} referrerPolicy="no-referrer"/></div><motion.div className="vb-detail-note" initial={reduce?{}:{opacity:0,x:12}} animate={{opacity:1,x:0}} transition={{duration:reduce?0:.35,delay:reduce?0:.16}}><span className="vb-handwritten">{year}</span><h2>{card.title}</h2><div className="vb-note-rule"/><p>{card.meaning||'Um dia, vou escrever aqui o que esse sonho significa para mim.'}</p>{demo&&card.source&&<a href={card.source} target="_blank" rel="noopener noreferrer">Inspiração no Pinterest <ExternalLink size={13}/></a>}<button className="vb-edit" onClick={()=>{setPicked(null);onEdit(card)}}><PenLine size={16}/> Editar significado</button></motion.div></motion.div></motion.div>}</AnimatePresence>,document.body)}
  </LayoutGroup>
}
