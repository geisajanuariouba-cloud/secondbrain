"use client";
import {useHealthReducedMotion} from "@/lib/use-health-motion";
import {useId} from "react";
import { motion } from "framer-motion";
import type { ExerciseCatalogItem } from "@/lib/health-training";
type Point=[number,number];
type Figure={head:Point;shoulder:Point;hip:Point;elbow1:Point;hand1:Point;elbow2:Point;hand2:Point;knee1:Point;foot1:Point;knee2:Point;foot2:Point};
const neutral:Figure={head:[150,49],shoulder:[150,80],hip:[150,151],elbow1:[120,120],hand1:[123,155],elbow2:[180,120],hand2:[177,155],knee1:[131,198],foot1:[125,245],knee2:[169,198],foot2:[175,245]};
const frames:Record<string,[Partial<Figure>,Partial<Figure>]> ={
 squat:[{}, {head:[172,77],shoulder:[165,108],hip:[122,172],elbow1:[142,123],hand1:[187,117],elbow2:[188,123],hand2:[209,114],knee1:[179,201],knee2:[185,205],foot1:[151,245],foot2:[179,245]}],
 hinge:[{}, {head:[218,112],shoulder:[196,130],hip:[138,158],elbow1:[196,171],hand1:[191,220],elbow2:[222,172],hand2:[219,220],knee1:[149,203],knee2:[166,203],foot1:[144,245],foot2:[175,245]}],
 extension:[{head:[132,63],shoulder:[132,94],hip:[131,158],knee1:[195,158],knee2:[203,161],foot1:[199,226],foot2:[207,229],elbow1:[119,130],elbow2:[149,129],hand1:[121,159],hand2:[157,158]}, {head:[132,63],shoulder:[132,94],hip:[131,158],knee1:[195,158],knee2:[203,161],foot1:[249,151],foot2:[253,169],elbow1:[119,130],elbow2:[149,129],hand1:[121,159],hand2:[157,158]}],
 pull:[{elbow1:[115,52],hand1:[102,17],elbow2:[185,52],hand2:[198,17],knee1:[122,197],knee2:[178,197]}, {elbow1:[101,109],hand1:[98,75],elbow2:[199,109],hand2:[202,75],knee1:[122,197],knee2:[178,197]}],
 curl:[{elbow1:[121,131],hand1:[122,165],elbow2:[179,131],hand2:[180,165]}, {elbow1:[121,131],hand1:[121,94],elbow2:[179,131],hand2:[179,94]}],
 press:[{elbow1:[104,106],hand1:[106,69],elbow2:[196,106],hand2:[194,69]}, {elbow1:[122,37],hand1:[127,8],elbow2:[178,37],hand2:[173,8]}],
 pushdown:[{elbow1:[121,122],hand1:[98,98],elbow2:[179,122],hand2:[202,98]}, {elbow1:[121,122],hand1:[122,164],elbow2:[179,122],hand2:[178,164]}],
 raise:[{head:[57,205],shoulder:[84,221],hip:[163,228],elbow1:[116,237],hand1:[159,239],elbow2:[116,230],hand2:[155,232],knee1:[220,226],foot1:[274,222],knee2:[226,232],foot2:[278,228]}, {head:[57,205],shoulder:[84,221],hip:[163,228],elbow1:[116,237],hand1:[159,239],elbow2:[116,230],hand2:[155,232],knee1:[178,169],foot1:[190,112],knee2:[186,174],foot2:[198,117]}],
 pushup:[{head:[68,130],shoulder:[97,143],hip:[174,183],elbow1:[98,190],hand1:[104,239],elbow2:[113,188],hand2:[119,239],knee1:[237,235],foot1:[278,213],knee2:[244,235],foot2:[283,215]}, {head:[65,190],shoulder:[97,197],hip:[176,218],elbow1:[76,224],hand1:[104,239],elbow2:[89,224],hand2:[119,239],knee1:[237,235],foot1:[278,213],knee2:[244,235],foot2:[283,215]}],
 jack:[{}, {elbow1:[105,47],hand1:[128,14],elbow2:[195,47],hand2:[172,14],knee1:[100,197],foot1:[78,245],knee2:[200,197],foot2:[222,245]}],
 row:[{head:[203,83],shoulder:[181,102],hip:[130,158],elbow1:[183,165],hand1:[181,205],elbow2:[200,165],hand2:[199,205]}, {head:[203,83],shoulder:[181,102],hip:[130,158],elbow1:[143,117],hand1:[181,155],elbow2:[160,118],hand2:[199,155]}],
 bridge:[{head:[51,218],shoulder:[81,229],hip:[163,232],elbow1:[109,238],hand1:[146,242],elbow2:[112,234],hand2:[149,238],knee1:[211,178],foot1:[251,241],knee2:[218,181],foot2:[258,241]}, {head:[51,218],shoulder:[81,229],hip:[160,180],elbow1:[109,238],hand1:[146,242],elbow2:[112,234],hand2:[149,238],knee1:[211,178],foot1:[251,241],knee2:[218,181],foot2:[258,241]}],
 lunge:[{knee1:[106,194],foot1:[72,245],knee2:[191,198],foot2:[230,245]}, {head:[145,80],shoulder:[145,111],hip:[145,176],elbow1:[115,149],hand1:[118,182],elbow2:[175,149],hand2:[172,182],knee1:[82,186],foot1:[72,245],knee2:[188,235],foot2:[230,245]}],
};
const path=(a:Point,b:Point,c?:Point)=>`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}${c?` L ${c[0]} ${c[1]}`:""}`;
export function TrainingIllustration({exercise,play=true,small=false}:{exercise:ExerciseCatalogItem;play?:boolean;small?:boolean}){
 const reduced=useHealthReducedMotion(),[first,second]=frames[exercise.motion]??[{},{}],f={...neutral,...first},s={...neutral,...second};
 const anim=play&&!reduced&&!small;
 const seg=(x:keyof Figure,y:keyof Figure,z?:keyof Figure)=>[path(f[x],f[y],z?f[z]:undefined),path(s[x],s[y],z?s[z]:undefined),path(f[x],f[y],z?f[z]:undefined)];
 const leg=exercise.muscle.some(m=>["Quadríceps","Glúteos","Posterior","Pernas"].includes(m));
 const arm=exercise.muscle.some(m=>["Peito","Ombros","Bíceps","Tríceps","Costas"].includes(m));
 const core=exercise.muscle.includes("Abdomen");
 const id=useId().replace(/[^a-zA-Z0-9_-]/g,"");
 const transition={repeat:Infinity,duration:3.3,ease:"easeInOut" as const};
 const limb=(a:keyof Figure,b:keyof Figure,c:keyof Figure|undefined,active:boolean,width:number)=><g key={a+b}>{[width+8,width].map((w,i)=><motion.path key={i} d={seg(a,b,c)[0]} animate={anim?{d:seg(a,b,c)}:{d:seg(a,b,c)[0]}} transition={anim?transition:{duration:0}} stroke={i===0?"var(--gym-figure-outline,#29384d)":active?"var(--gym-figure-lit,#8fe8c0)":"var(--gym-figure-rest,#8798ad)"} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" fill="none"/>)}</g>;
 return <svg viewBox="0 0 300 270" role="img" aria-label={`Ilustração esquemática do movimento ${exercise.name}`} style={{display:"block",width:"100%",height:"100%",maxHeight:small?undefined:310}}>
  <defs><radialGradient id={`halo${id}`}><stop stopColor="#62bba9" stopOpacity=".17"/><stop offset="1" stopColor="var(--gym-stage-edge,#142032)" stopOpacity="0"/></radialGradient></defs>
  <ellipse cx="150" cy="136" rx="145" ry="120" fill={`url(#halo${id})`}/>
  <g fill="none" stroke="var(--gym-figure-grid,#8099b0)" strokeOpacity=".22"><path d="M25 252 H275"/><ellipse cx="150" cy="252" rx="95" ry="9"/><ellipse cx="150" cy="252" rx="130" ry="14" strokeDasharray="3 6"/><path d="M30 45h20m-10-10v20M250 45h20m-10-10v20"/></g>
  {exercise.motion==="extension"&&<path d="M105 122v57h85m-56 0v60m-25 0h54" stroke="var(--gym-figure-equipment,#53667f)" strokeWidth="9" fill="none" strokeLinecap="round"/>}
  {exercise.motion==="pull"&&<path d="M76 242V8h148v234M98 13h104" stroke="var(--gym-figure-equipment,#53667f)" strokeWidth="4" fill="none"/>}
  {limb("hip","knee1","foot1",leg,15)}{limb("hip","knee2","foot2",leg,15)}
  {limb("shoulder","hip",undefined,core,28)}
  {limb("shoulder","elbow1","hand1",arm,10)}{limb("shoulder","elbow2","hand2",arm,10)}
  <motion.circle cx={f.head[0]} cy={f.head[1]} r="20" fill="var(--gym-figure-nose,#95a8bd)" stroke="var(--gym-figure-outline,#34465b)" strokeWidth="5" animate={anim?{cx:[f.head[0],s.head[0],f.head[0]],cy:[f.head[1],s.head[1],f.head[1]]}:{cx:f.head[0],cy:f.head[1]}} transition={anim?transition:{duration:0}}/>
  {exercise.equipment==="Halteres"&&[["hand1"],["hand2"]].map(([key])=>{const a=f[key as keyof Figure],b=s[key as keyof Figure];return <motion.rect key={key} x={a[0]-15} y={a[1]-5} width="30" height="10" rx="5" fill="var(--gym-figure-equipment,#30465e)" stroke="var(--gym-figure-rest,#a8c2d6)" strokeWidth="2" animate={anim?{x:[a[0]-15,b[0]-15,a[0]-15],y:[a[1]-5,b[1]-5,a[1]-5]}:undefined} transition={transition}/>;})}
 </svg>;
}
