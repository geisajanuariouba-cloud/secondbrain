export type Landmark = {x:number; y:number; z?:number; visibility?:number; presence?:number};
export type ExerciseKind = "squat"|"knee-pushup"|"jack"|"leg-raise"|"curl"|"stiff"|"extension"|"pulldown"|"press"|"triceps";
export type ExerciseProfile = {kind:ExerciseKind; name:string; camera:string; sets:number; reps:number; category:string; start:number; end:number; ascending?:boolean};
const side = "Deixe o celular ou computador de lado, com o corpo todo visível.";
const front = "Posicione a câmera de frente, com braços e pés dentro da imagem.";
export const COACH_PROFILES: ExerciseProfile[] = [
 {kind:"squat",name:"Agachamento livre",camera:side,sets:4,reps:12,category:"A",start:155,end:115},
 {kind:"knee-pushup",name:"Flexão com joelhos",camera:side,sets:3,reps:10,category:"Livre",start:150,end:115},
 {kind:"jack",name:"Polichinelo",camera:front,sets:3,reps:15,category:"Livre",start:.28,end:.78,ascending:true},
 {kind:"leg-raise",name:"Abdominal infra",camera:side,sets:4,reps:20,category:"D",start:145,end:105},
 {kind:"curl",name:"Rosca direta",camera:side,sets:3,reps:12,category:"B",start:150,end:85},
 {kind:"stiff",name:"Stiff",camera:side,sets:4,reps:12,category:"A",start:155,end:120},
 {kind:"extension",name:"Cadeira extensora",camera:side,sets:3,reps:15,category:"A",start:105,end:145,ascending:true},
 {kind:"pulldown",name:"Puxada frontal",camera:front,sets:4,reps:12,category:"B",start:150,end:100},
 {kind:"press",name:"Desenvolvimento",camera:front,sets:4,reps:10,category:"C",start:105,end:150,ascending:true},
 {kind:"triceps",name:"Tríceps corda",camera:side,sets:3,reps:15,category:"C",start:100,end:145,ascending:true},
];
export const POSE_CONNECTIONS = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[27,31],[24,26],[26,28],[28,32]] as const;
export function visible(p:Landmark|undefined) {return !!p && Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??0)>=.65&&(p.presence??1)>=.6;}
export function angle(a:Landmark,b:Landmark,c:Landmark) {
 const u=[a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0)],v=[c.x-b.x,c.y-b.y,(c.z??0)-(b.z??0)];
 const norm=Math.hypot(...u)*Math.hypot(...v);
 if(norm<.000001) return NaN;
 return Math.acos(Math.max(-1,Math.min(1,u.reduce((s,x,i)=>s+x*v[i],0)/norm)))*180/Math.PI;
}
type Observation={value:number;hint?:string};
export function observePose(kind:ExerciseKind, image:Landmark[], world:Landmark[], ratio=1):Observation|null {
 if(image.length<33) return null;
 const reliable=(ids:number[])=>ids.every(id=>visible(image[id]));
 // World coordinates when confident, or aspect-corrected image distances.
 const scaled=image.map(p=>({...p,x:p.x*ratio,z:0}));
 const point=(i:number)=>world.length===33 && Number.isFinite(world[i]?.x)&&Number.isFinite(world[i]?.y) ? world[i] : scaled[i];
 const tri=(ids:number[])=>reliable(ids)?angle(point(ids[0]),point(ids[1]),point(ids[2])):NaN;
 const best=(left:number[],right:number[])=>{
   const a=tri(left),b=tri(right);
   if(Number.isFinite(a)&&Number.isFinite(b)) return (a+b)/2;
   return Number.isFinite(a)?a:b;
 };
 if(kind==="jack") {
   if(!reliable([11,12,15,16,23,24,27,28]))return null;
   const sh=(scaled[11].y+scaled[12].y)/2,hip=(scaled[23].y+scaled[24].y)/2, torso=Math.abs(hip-sh);
   if(torso<.03) return null;
   const arm=Math.min((sh-scaled[15].y)/torso,(sh-scaled[16].y)/torso);
   const shoulderWidth=Math.abs(scaled[11].x-scaled[12].x);
   if(shoulderWidth<.025) return null;
   const legs=Math.abs(scaled[27].x-scaled[28].x)/shoulderWidth;
   // Require both arm and leg phases, avoid counting a single stationary limb.
   const a=Math.max(0,Math.min(1,(arm+.65)/1.05)),l=Math.max(0,Math.min(1,(legs-.45)/1.1));
   const value=(Math.max(a,l)<=.28)?Math.max(a,l):(Math.min(a,l)>=.78)?Math.min(a,l):.5;
   return {value,hint:Math.abs(a-l)>.45?"Braços e pernas parecem fora de sincronia. Faça a abertura e o fechamento juntos, no seu ritmo.":undefined};
 }
 let value:number;
 if(kind==="squat"||kind==="extension") value=best([23,25,27],[24,26,28]);
 else if(kind==="stiff"||kind==="leg-raise") value=best([11,23,25],[12,24,26]);
 else value=best([11,13,15],[12,14,16]);
 if(!Number.isFinite(value))return null;
 if(kind==="knee-pushup"){
   const alignment=best([11,23,25],[12,24,26]);
   if(!Number.isFinite(alignment)) return null;
   return {value,hint:alignment<145?"O tronco parece mudar de alinhamento. Faça com controle, sem forçar.":undefined};
 }
 // A webcam cannot infer load, pain, spinal integrity or injury. Flag only visible signals.
 if(kind==="pulldown"||kind==="press"||kind==="leg-raise"){
   const ids=kind==="leg-raise"?[[11,23,25],[12,24,26]]:[[11,13,15],[12,14,16]];
   const l=tri(ids[0]),r=tri(ids[1]);
   if(Number.isFinite(l)&&Number.isFinite(r)&&Math.abs(l-r)>25)return {value,hint:"A câmera percebe diferença entre os lados. Se estiver confortável, mantenha os movimentos parecidos."};
 }
 if(kind==="curl"||kind==="triceps"){
   const sideIds=reliable([11,13,23])?[11,13,23]:reliable([12,14,24])?[12,14,24]:null;
   if(sideIds){const [shoulder,elbow,hip]=sideIds.map(i=>scaled[i]);const trunk=Math.hypot(shoulder.x-hip.x,shoulder.y-hip.y);if(trunk>.04&&Math.abs(elbow.x-shoulder.x)>.68*trunk)return {value,hint:"O cotovelo parece se deslocar. Observe a posição do braço e mantenha o movimento controlado."};}
 }
 return {value};
}
export type RepState = {phase:"ready"|"outward";stable:number;reps:number;lastRep:number;lastSeen:number;excursionAt:number;extreme:number|null;endStable:number;endReached:boolean};
export const freshRepState=(reps=0):RepState=>({phase:"ready",stable:0,reps,lastRep:0,lastSeen:0,excursionAt:0,extreme:null,endStable:0,endReached:false});
export function advanceRep(previous:RepState,observation:Observation|null,profile:ExerciseProfile,now:number):{state:RepState;counted:boolean;hint:string|null}{
 if(!observation||!Number.isFinite(observation.value))return {state:now-previous.lastSeen>450?{...freshRepState(previous.reps),lastRep:previous.lastRep}:previous,counted:false,hint:"Enquadre os pontos do corpo necessários."};
 // Lost tracking or tab suspension resets the partial movement.
 const p=previous.lastSeen && now-previous.lastSeen>450?{...freshRepState(previous.reps),lastRep:previous.lastRep}:previous;
 const x=observation.value,asc=!!profile.ascending,atStart=asc?x<=profile.start:x>=profile.start,atEnd=asc?x>=profile.end:x<=profile.end;
 const state={...p,lastSeen:now}; let hint=observation.hint??null;
 if(p.phase==="ready"){
  if(atStart){state.stable=Math.min(5,p.stable+1);state.extreme=x;}
  else if(p.stable>=2){state.phase="outward";state.excursionAt=now;state.extreme=x;state.stable=0;state.endStable=atEnd?1:0;}
  else{state.stable=0;hint="Volte à posição inicial confortável para começar.";}
  return {state,counted:false,hint};
 }
 const extreme=p.extreme===null?x:asc?Math.max(p.extreme,x):Math.min(p.extreme,x);state.extreme=extreme;
 state.endStable=atEnd?p.endStable+1:0; state.endReached=p.endReached||state.endStable>=2;
 const reached=state.endReached;
 if(atEnd&&!atStart&&now-p.excursionAt<150) return {state,counted:false,hint:"Mantenha o movimento controlado."};
 if(atStart){
  state.stable=p.stable+1;
  if(state.stable>=2){
   const duration=now-p.excursionAt;
   const counted=reached&&duration>=(profile.kind==="jack"?250:450)&&duration<15000&&(!p.lastRep||now-p.lastRep>=(profile.kind==="jack"?350:600));
   if(counted) return {state:{...freshRepState(p.reps+1),stable:2,lastRep:now,lastSeen:now},counted:true,hint};
   return {state:{...freshRepState(p.reps),stable:2,lastRep:p.lastRep,lastSeen:now},counted:false,hint:reached?"Repita no seu ritmo, com controle.":"O movimento ficou curto para a contagem. Respeite sua amplitude confortável."};
  }
 }else state.stable=0;
 return {state,counted:false,hint};
}
export type CoachSet={number:number;reps:number;completed:boolean};
export type CoachSession={id:string;date:string;exercise:string;category:string;targets:{sets:number;reps:number};sets:CoachSet[];finished:boolean};
export function upsertSession(rows:CoachSession[],session:CoachSession):CoachSession[]{
 return [session,...rows.filter(row=>row.id!==session.id)];
}
export function setResult(session:CoachSession,index:number,reps:number,finished=false):CoachSession{
 if(!Number.isInteger(index)||index<1||index>session.targets.sets||!Number.isInteger(reps)||reps<0) return session;
 const old=session.sets.find(s=>s.number===index);
 if(old?.completed) return session;
 const sets=[...session.sets.filter(s=>s.number!==index),{number:index,reps,completed:reps>=session.targets.reps}].sort((a,b)=>a.number-b.number);
 return {...session,sets,finished:finished||sets.filter(s=>s.completed).length===session.targets.sets};
}
