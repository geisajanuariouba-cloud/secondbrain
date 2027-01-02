"use client";
import {useHealthReducedMotion} from "@/lib/use-health-motion";
import {motion} from "framer-motion";
import {useId,useState} from "react";
import type {Muscle,MuscleStat} from "@/lib/health-overview";
type Shape={m:Muscle;d:string};
const front:Shape[]=[
 {m:"Ombros",d:"M71 66 C61 62 48 66 42 78 C38 86 40 96 46 101 C55 101 65 90 70 79 C74 73 74 69 71 66Z"},
 {m:"Peitoral",d:"M74 71 C81 68 90 69 96 75 C99 80 98 91 95 99 C89 104 79 105 70 101 C64 98 63 94 66 88 C70 80 72 75 74 71Z"},
 {m:"Bíceps",d:"M47 103 C53 101 61 105 61 113 C61 123 55 134 49 141 C44 146 40 140 41 132 C41 122 44 111 47 103Z"},
 {m:"Antebraços",d:"M42 144 C47 143 49 148 47 156 C44 168 40 181 35 186 C32 189 28 186 30 178 C32 165 35 152 42 144Z"},
 {m:"Abdômen",d:"M80 108 C85 105 91 105 96 109 L96 121 C93 124 86 125 81 122 C79 119 79 112 80 108Z"},
 {m:"Abdômen",d:"M82 127 C86 125 91 126 96 127 L96 139 C91 143 85 141 83 138 C82 136 81 130 82 127Z"},
 {m:"Abdômen",d:"M84 145 C88 142 92 143 96 144 L96 160 C93 164 89 161 87 157 C85 153 84 149 84 145Z"},
 {m:"Abdômen",d:"M70 105 C73 104 76 108 76 114 C77 129 81 143 85 155 C87 161 84 167 79 165 C71 161 67 149 67 135 C67 123 67 113 70 105Z"},
 {m:"Quadríceps",d:"M75 172 C82 167 91 173 94 183 C94 199 88 223 81 236 C77 245 72 242 70 232 C65 214 66 188 75 172Z"},
 {m:"Quadríceps",d:"M67 176 C62 184 59 197 60 211 C60 222 63 234 69 240 C72 243 74 240 72 234 C66 213 64 195 69 181 C70 178 70 175 67 176Z"},
 {m:"Panturrilhas",d:"M67 253 C72 249 79 252 81 260 C82 272 76 290 70 304 C67 310 64 309 62 302 C59 289 61 273 64 262 C65 258 66 255 67 253Z"},
];
const back:Shape[]=[
 {m:"Costas",d:"M88 61 C82 60 69 65 62 73 C67 82 79 97 91 110 C96 112 98 103 98 92 L98 75 C94 70 90 65 88 61Z"},
 {m:"Ombros",d:"M69 66 C59 62 47 68 42 81 C39 89 41 97 49 100 C57 98 66 88 70 79 C73 72 73 69 69 66Z"},
 {m:"Costas",d:"M63 91 C69 94 75 104 85 111 C91 115 97 118 97 127 L96 150 C95 160 90 165 85 160 C75 151 69 139 66 125 C63 111 61 100 63 91Z"},
 {m:"Tríceps",d:"M48 103 C55 100 61 105 60 113 C61 124 55 137 48 142 C42 145 40 138 42 129 C43 118 46 108 48 103Z"},
 {m:"Antebraços",d:"M42 144 C47 144 49 149 46 158 C43 171 39 181 35 187 C30 190 28 185 30 178 C33 164 36 150 42 144Z"},
 {m:"Glúteos",d:"M74 165 C81 157 91 158 96 171 C99 182 94 192 86 194 C75 196 65 190 65 181 C65 174 70 169 74 165Z"},
 {m:"Posteriores",d:"M70 196 C77 200 85 199 92 195 C95 201 91 217 86 231 C83 242 77 247 73 239 C67 226 63 211 65 201 C66 197 68 195 70 196Z"},
 {m:"Panturrilhas",d:"M70 251 C77 249 82 257 82 266 C82 279 76 293 70 306 C67 311 64 308 62 301 C59 288 61 271 66 258 C67 255 68 253 70 251Z"},
];
const half="M100 57 C92 57 90 59 86 62 C76 62 67 61 55 66 C40 69 37 83 38 96 C36 111 32 126 32 139 C30 151 24 165 23 177 C20 183 18 189 18 193 C18 197 20 199 24 199 L29 197 C33 194 33 188 35 183 C41 172 46 158 48 145 C51 133 58 122 63 111 C64 124 64 137 67 149 C69 157 70 163 67 172 C62 182 57 198 58 211 C58 224 64 240 64 249 C61 260 58 272 58 286 C58 298 62 306 62 313 C59 318 56 321 55 326 C60 329 73 329 77 326 C78 320 76 316 77 311 C80 298 84 283 85 271 C85 262 82 256 83 249 C86 238 90 225 92 212 C95 200 96 190 100 185";
const base=half+" L100 57Z";
const feature="M100 14 C86 14 80 23 81 38 C81 49 88 56 93 58 L91 64 Q100 69 109 64 L107 58 C112 55 119 47 119 36 C119 23 112 14 100 14Z";
export function MuscleAtlas({stats,selected,onSelect}:{stats:Record<Muscle,MuscleStat>;selected:Muscle;onSelect:(m:Muscle)=>void}){
 const id=useId().replace(/:/g,""),max=Math.max(1,...Object.values(stats).map(x=>x.sets)),reduce=useHealthReducedMotion(),[hover,setHover]=useState<Muscle|null>(null);
 return <div className="atlas-body-grid">
 {([["Frente",front],["Costas",back]] as const).map(([label,shapes],idx)=>{
 const prefix=id+"-"+idx;
 return <div key={label} className="atlas-figure"><svg viewBox="13 5 174 330" role="group" aria-label={"Mapa muscular — "+label} className="atlas-svg">
 <defs>
 <linearGradient id={prefix+"-body"} x1="0" y1="0" x2="1" y2=".25"><stop stopColor="#8da1b5"/><stop offset=".27" stopColor="#d0dce7"/><stop offset=".55" stopColor="#847e95"/><stop offset=".78" stopColor="#4f5c75"/><stop offset="1" stopColor="#26364d"/></linearGradient>
 <radialGradient id={prefix+"-head"} cx=".33" cy=".25" r=".85"><stop stopColor="#eef1fc"/><stop offset=".4" stopColor="#bdc9d9"/><stop offset=".76" stopColor="#768398"/><stop offset="1" stopColor="#37455d"/></radialGradient>
 <radialGradient id={prefix+"-steel"} cx=".31" cy=".24" r=".86"><stop stopColor="#dfe7ef"/><stop offset=".22" stopColor="#b3c1d0"/><stop offset=".54" stopColor="#8497ad"/><stop offset=".84" stopColor="#4e617a"/><stop offset="1" stopColor="#34415a"/></radialGradient>
 <radialGradient id={prefix+"-active"} cx=".33" cy=".22" r=".9"><stop stopColor="#fff4b7"/><stop offset=".32" stopColor="#f5d38b"/><stop offset=".62" stopColor="#cc8e42"/><stop offset="1" stopColor="#664323"/></radialGradient>
 <filter id={prefix+"-glow"} x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#a29aff" floodOpacity=".75"/></filter>
 <filter id={prefix+"-raised"} x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx=".2" dy="1" stdDeviation=".65" floodColor="#0f2036" floodOpacity=".5"/></filter>
 </defs>
 <ellipse cx="100" cy="328" rx="65" ry="5" fill="#56708a" opacity=".15"/>
 <g fill={"url(#"+prefix+"-body)"} stroke="#64768f" strokeWidth=".45"><path d={base}/><path d={base} transform="translate(200 0) scale(-1 1)"/></g>
 <path d={feature} fill={"url(#"+prefix+"-head)"} stroke="#8495ac" strokeWidth=".5"/>
 {idx===0?<path d="M85 34 Q100 30 115 34 M88 48 Q100 52 112 48" fill="none" stroke="#8592a7" strokeWidth=".45" opacity=".24"/>:<path d="M84 34 Q100 21 117 34" fill="none" stroke="#eaf0f7" opacity=".35" strokeWidth=".65"/>}
 <path d="M94 63 Q100 69 106 63 M65 247 Q73 242 81 247 M119 247 Q127 242 135 247" fill="none" stroke="#dae5f1" opacity=".42" strokeWidth=".8"/>
 {[false,true].map(mirror=><g key={String(mirror)} transform={mirror?"translate(200 0) scale(-1 1)":undefined}>
 {shapes.map((s,k)=>{const n=stats[s.m].sets,active=s.m===selected,over=hover===s.m;return <motion.path key={k} d={s.d} role="button" tabIndex={mirror?-1:0} aria-label={s.m+", "+n+" séries registradas"} aria-pressed={active} onMouseEnter={()=>setHover(s.m)} onMouseLeave={()=>setHover(null)} onClick={()=>onSelect(s.m)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onSelect(s.m)}}} initial={false} animate={{opacity:n?Math.max(.74,n/max):.96}} transition={{duration:reduce?0:.35}} fill={"url(#"+prefix+(n?"-active":"-steel")+")"} stroke={active||over?"#a49aff":"#485b73"} strokeWidth={active||over?1.15:.55} filter={"url(#"+prefix+(active||over?"-glow":"-raised")+")"} className="atlas-muscle"/>})}
 </g>)}
 </svg><span>{label}</span></div>})}
 </div>
}
