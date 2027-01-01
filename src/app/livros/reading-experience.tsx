"use client";
import {useEffect,useRef,useState} from "react";
import {BookOpen, Sprout, Clock, LampDesk, Flower2, Globe2, Trophy, Feather, Coffee, Moon, Gem, CandlestickChart, Music2, Star, Hourglass, Leaf, Heart, Camera, Telescope} from "lucide-react";
export type InteractionSound="tap"|"open"|"place"|"success"|"start"|"finish";
export function useReadingSound(enabled:boolean){
 const context=useRef<AudioContext|null>(null);
 useEffect(()=>()=>{if(context.current)void context.current.close();},[]);
 return (type:InteractionSound="tap")=>{
   if(!enabled||typeof window==="undefined")return;
   try{
     const ac=context.current??new AudioContext();context.current=ac;
     if(ac.state==="suspended")void ac.resume();
     const now=ac.currentTime;
     if(type==="open"||type==="place"){
       // Quiet paper/wood texture, generated from short filtered noise.
       const length=ac.sampleRate*(type==="open"?.16:.065);
       const buf=ac.createBuffer(1,Math.round(length),ac.sampleRate),samples=buf.getChannelData(0);
       for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*Math.pow(1-i/samples.length,2);
       const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain();
       source.buffer=buf;filter.type="lowpass";filter.frequency.value=type==="open"?1800:500;gain.gain.value=.075;
       source.connect(filter).connect(gain).connect(ac.destination);source.start(now);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};return;
     }
     const tones=type==="success"||type==="finish"?[523,659,784]:type==="start"?[392,523]:[480];
     tones.forEach((hz,i)=>{const o=ac.createOscillator(),g=ac.createGain(),at=now+i*.065;
       o.type="sine";o.frequency.value=hz;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.035,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+.115);
       o.connect(g).connect(ac.destination);o.start(at);o.stop(at+.12);o.onended=()=>{o.disconnect();g.disconnect();};
     });
   }catch{/* Sound is optional; all interactions remain available. */}
 };
}
const icons={plant:Sprout,clock:Clock,lamp:LampDesk,vase:Flower2,globe:Globe2,trophy:Trophy,feather:Feather,coffee:Coffee,moon:Moon,gem:Gem,candle:CandlestickChart,music:Music2,star:Star,hourglass:Hourglass,leaf:Leaf,heart:Heart,camera:Camera,telescope:Telescope};
export function ShelfObject({id,size=36}:{id:string;size?:number}){
 const Icon=icons[id as keyof typeof icons]||BookOpen;
 return <span className={"rl-ornament ornament-"+id}><Icon size={size} strokeWidth={1.35}/></span>;
}
export function ReadingLine({points,labels}:{points:{key:string;seconds:number;pages:number}[];labels:string[]}){
 const [active,setActive]=useState(-1),max=Math.max(1800,Math.ceil(Math.max(0,...points.map(p=>p.seconds))/1800)*1800);
 const X=(i:number)=>44+i*710/Math.max(1,points.length-1),Y=(s:number)=>230-s/max*196;
 const line=points.map((p,i)=>(i?"L":"M")+X(i)+" "+Y(p.seconds)).join(" ");
 const area=points.length?line+" L "+X(points.length-1)+" 230 L 44 230 Z":"";
 return <div className="rl-line-chart">
  <svg viewBox="0 0 780 270" role="img" aria-label="Gráfico de tempo de leitura" preserveAspectRatio="xMidYMid meet">
   <defs><linearGradient id="rl-reading-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity=".24"/><stop offset="100%" stopColor="currentColor" stopOpacity=".015"/></linearGradient></defs>
   {Array.from({length:5},(_,i)=>{const value=max*i/4,y=Y(value);return <g key={i}><line x1="44" x2="754" y1={y} y2={y} className="rl-chart-grid"/><text x="35" y={y+4} textAnchor="end" className="rl-chart-label">{value/60>=60?(value/3600).toFixed(1)+"h":Math.round(value/60)+"m"}</text></g>;})}
   {points.map((p,i)=><g key={p.key}><line x1={X(i)} x2={X(i)} y1="34" y2="230" className="rl-chart-grid"/>{labels[i]&&<text x={X(i)} y="253" textAnchor="middle" className="rl-chart-label">{labels[i]}</text>}</g>)}
   <path d={area} fill="url(#rl-reading-fill)" className="rl-chart-area"/><path d={line} fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" pathLength="1" className="rl-chart-line"/>
   {points.map((p,i)=><g key={p.key} onMouseEnter={()=>setActive(i)} onMouseLeave={()=>setActive(-1)} onFocus={()=>setActive(i)} onBlur={()=>setActive(-1)} onClick={()=>setActive(active===i?-1:i)} tabIndex={0} role="button" aria-label={p.key+": "+Math.round(p.seconds/60)+" minutos, "+p.pages+" páginas"}><rect x={X(i)-Math.min(25,350/points.length)} y="34" width={Math.min(50,700/points.length)} height="196" fill="transparent"/><circle cx={X(i)} cy={Y(p.seconds)} r={active===i?7:3} fill="currentColor"/></g>)}
  </svg>
  {active>=0&&points[active]&&<div className="rl-chart-tooltip" role="status">{points[active].key} · {Math.round(points[active].seconds/60)} min · {points[active].pages} páginas</div>}
 </div>;
}
