"use client";
import {motion,useReducedMotion} from "framer-motion";
import type {Muscle,MuscleStat} from "@/lib/health-overview";
type Shape={m:Muscle;d:string};
const front:Shape[]=[
 {m:"Ombros",d:"M70 65 Q45 64 40 85 L52 104 Q63 95 70 76Z"},
 {m:"Peitoral",d:"M71 70 Q86 66 97 75 L97 103 Q78 108 62 95Z"},
 {m:"Bíceps",d:"M54 103 Q65 104 60 122 L48 143 Q40 128 45 113Z"},
 {m:"Antebraços",d:"M42 143 Q49 143 48 157 L37 185 L29 181 34 157Z"},
 {m:"Abdômen",d:"M81 109 L96 110 96 125 82 124Z"},
 {m:"Abdômen",d:"M82 129 L96 128 96 143 84 143Z"},
 {m:"Abdômen",d:"M84 147 L96 147 96 164 88 160Z"},
 {m:"Abdômen",d:"M70 106 L78 113 80 143 87 166 73 158 Q68 131 70 106Z"},
 {m:"Quadríceps",d:"M72 171 Q87 166 94 180 L91 220 81 245 70 230 Q65 204 72 171Z"},
 {m:"Quadríceps",d:"M70 174 L65 198 68 230 76 245 61 232 60 205Z"},
 {m:"Panturrilhas",d:"M68 254 Q79 248 82 262 L73 296 66 311 61 285Z"},
];
const back:Shape[]=[
 {m:"Costas",d:"M87 62 Q70 62 62 72 L80 96 97 111 97 78Z"},
 {m:"Ombros",d:"M70 67 Q46 64 40 85 L53 101 68 86Z"},
 {m:"Costas",d:"M62 91 Q72 111 95 117 L95 152 86 165 72 149 66 125Z"},
 {m:"Tríceps",d:"M51 103 Q63 104 61 121 L50 143 Q40 129 43 112Z"},
 {m:"Antebraços",d:"M42 143 Q50 145 47 159 L36 185 28 181 34 157Z"},
 {m:"Glúteos",d:"M73 164 Q87 155 97 171 L97 188 Q78 198 65 185Z"},
 {m:"Posteriores",d:"M69 193 Q82 198 94 190 L89 223 79 245 69 243 63 223Z"},
 {m:"Panturrilhas",d:"M69 251 Q80 248 83 265 L77 290 69 312 61 291 63 267Z"},
];
const bodyPath="M100 14 C89 14 82 23 82 38 Q83 51 91 56 L88 61 Q76 61 60 64 Q42 65 37 87 L38 103 32 126 32 140 25 158 21 181 18 191 22 199 30 198 36 182 46 157 48 143 58 122 64 113 65 139 70 162 62 184 57 205 60 230 64 249 59 272 59 294 62 312 57 322 55 327 76 327 79 320 76 310 83 285 85 264 83 248 91 221 97 189 100 184";
export function MuscleAtlas({stats,selected,onSelect}:{stats:Record<Muscle,MuscleStat>;selected:Muscle;onSelect:(m:Muscle)=>void}){
 const max=Math.max(1,...Object.values(stats).map(x=>x.sets));const reduce=useReducedMotion();
 return <div className="atlas-body-grid">
 {([["Frente",front],["Costas",back]] as const).map(([label,shapes],idx)=>
 <div key={label} className="atlas-figure"><svg viewBox="14 5 172 330" role="group" aria-label={"Mapa muscular — "+label} className="atlas-svg">
 <defs><linearGradient id={"atlas-skin-"+idx} x1="0" x2="1"><stop stopColor="#28343c"/><stop offset=".48" stopColor="#6b777d"/><stop offset="1" stopColor="#1d2b31"/></linearGradient><linearGradient id={"atlas-gold-"+idx} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f5e6a6"/><stop offset=".46" stopColor="#dca452"/><stop offset="1" stopColor="#7e482b"/></linearGradient></defs>
 <g fill={"url(#atlas-skin-"+idx+")"} stroke="#83929d" strokeWidth=".65"><path d={bodyPath+" L100 14Z"}/><path d={bodyPath+" L100 14Z"} transform="translate(200 0) scale(-1 1)"/></g>
 <path d="M94 61 L100 69 106 61 M100 72 V162 M64 249 Q73 244 82 249 M118 249 Q127 244 136 249" fill="none" stroke="#9eaab0" opacity=".45"/>
 {[false,true].map(mirror=><g key={String(mirror)} transform={mirror?"translate(200 0) scale(-1 1)":undefined}>
 {shapes.map((s,k)=>{const n=stats[s.m].sets,active=s.m===selected;return <motion.path key={k} d={s.d} role="button" tabIndex={mirror?-1:0} aria-label={s.m+", "+n+" séries registradas"} aria-pressed={active} onClick={()=>onSelect(s.m)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onSelect(s.m)}}} initial={false} animate={{opacity:n?Math.max(.54,n/max):.8}} transition={{duration:reduce?0:.45}} fill={n?"url(#atlas-gold-"+idx+")":"#43515a"} stroke={active?"#eaffb7":"#17232b"} strokeWidth={active?1.5:1.1} className="atlas-muscle"/>})}
 </g>)}
 </svg><span>{label}</span></div>)}
 </div>
}
