"use client";
import {useHealthData} from "@/lib/health-example";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { Camera, CameraOff, CheckCircle2, ChevronRight, Clock3, Dumbbell, Pause, Play, ShieldCheck, Volume2, VolumeX, X, ArrowLeft, Mic, MicOff, MessageCircle, RotateCcw, Activity, Target, Layers, Zap, AudioLines, ScanLine } from "lucide-react";
import {exercisePhoto} from "./training-overview";
import { todayLocalISO } from "@/lib/date-utils";
import { catalogItem,readPlans } from "@/lib/health-training";
import { playHealthFeedback } from "@/lib/health-feedback";
import { COACH_PROFILES, POSE_CONNECTIONS, advanceRep, freshRepState, observePose, setResult, visible, type CoachSession, type ExerciseProfile, type Landmark } from "./pose-coach-model";
import styles from "./pose-coach.module.css";
import { parseCoachIntent, remainingCue, statusCue, type CoachIntent } from "./pose-coach-dialogue";

const MODEL_SHA="59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a";
const MODEL_URL="https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
type Stage="setup"|"loading"|"active"|"paused"|"rest"|"done"|"error";
type LocalRecognition = {processLocally:boolean;lang:string;continuous:boolean;interimResults:boolean;start:()=>void;abort:()=>void;onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:((event:{error?:string})=>void)|null;onaudiostart?:(()=>void)|null;onend:(()=>void)|null};
type LocalRecognitionConstructor = {new():LocalRecognition;available?:(options:{langs:string[];processLocally:boolean})=>Promise<string>};
function localRecognitionConstructor():LocalRecognitionConstructor|undefined {
 if(typeof window==="undefined")return undefined;
 const w=window as unknown as {SpeechRecognition?:LocalRecognitionConstructor;webkitSpeechRecognition?:LocalRecognitionConstructor};
 return w.SpeechRecognition??w.webkitSpeechRecognition;
}
function clockLabel(seconds:number){return String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0");}
async function loadModel(){
 for(const url of ["/pose-coach/pose_landmarker_lite.task",MODEL_URL]){
  try{
   const response=await fetch(url,{credentials:url.startsWith("/")?"same-origin":"omit",signal:AbortSignal.timeout(25000)});
   if(!response.ok)continue;
   const bytes=new Uint8Array(await response.arrayBuffer());
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(b=>b.toString(16).padStart(2,"0")).join("");
   if(digest===MODEL_SHA)return bytes;
  }catch{/* The only fallback is the fixed official model. No user media is sent. */}
 }
 throw new Error("Não foi possível carregar o modelo de movimentos.");
}
function speak(text:string,enabled:boolean,onSpeaking?:(value:boolean)=>void,volume=1){
 if(!enabled||typeof window==="undefined"||!("speechSynthesis" in window)){onSpeaking?.(false);return;}
 try{
  const voices=window.speechSynthesis.getVoices();
  // Do not use a cloud narration service; use installed device voices when available.
  const voice=voices.find(v=>v.localService&&v.lang.toLowerCase()==="pt-br")??voices.find(v=>v.localService&&v.lang.toLowerCase().startsWith("pt"));
  if(!voice){onSpeaking?.(false);return;}
  window.speechSynthesis.cancel();
  const line=new SpeechSynthesisUtterance(text);line.lang="pt-BR";line.voice=voice;line.rate=1.04;line.volume=volume;line.onstart=()=>onSpeaking?.(true);line.onend=()=>onSpeaking?.(false);line.onerror=()=>onSpeaking?.(false);window.speechSynthesis.speak(line);
 }catch{onSpeaking?.(false);/* Visual cues remain available. */}
}

export type CoachTargets = {sets:number;reps:number;rest:number};
export type CoachPlanItem = CoachTargets & {name:string};
export type PoseCoachProps = {onSave:(session:CoachSession)=>boolean;onClose:()=>void;initialExercise?:string;initialTargets?:CoachTargets;initialPlan?:CoachPlanItem[];initialCategory?:string;onManualExercise?:(name:string)=>void};
function validTargets(candidate:CoachTargets|undefined,profile:ExerciseProfile):CoachTargets{
 if(candidate&&Number.isInteger(candidate.sets)&&candidate.sets>=1&&candidate.sets<=20&&Number.isInteger(candidate.reps)&&candidate.reps>=1&&candidate.reps<=999&&Number.isInteger(candidate.rest)&&candidate.rest>=0&&candidate.rest<=600)return {...candidate};
 return {sets:profile.sets,reps:profile.reps,rest:45};
}
export function PoseCoach({onSave,onClose,initialExercise,initialTargets,initialPlan,initialCategory,onManualExercise}:PoseCoachProps){
 const {example,storage}=useHealthData();
 const [unsupported,setUnsupported]=useState<string|null>(()=>initialExercise&&!COACH_PROFILES.some(p=>p.name===initialExercise)?initialExercise:null);
 const [profile,setProfile]=useState<ExerciseProfile>(()=>COACH_PROFILES.find(p=>p.name===initialExercise)??COACH_PROFILES.find(p=>p.name===initialPlan?.[0]?.name)??COACH_PROFILES[0]);
 const [targets,setTargets]=useState(()=>validTargets(initialTargets??initialPlan?.find(e=>e.name===initialExercise),profile));

 const [stage,setStage]=useState<Stage>("setup");
 const [camera,setCamera]=useState<"user"|"environment">("user");
 const [voice,setVoice]=useState(true),[voiceVolume,setVoiceVolume]=useState(.75);const volumeRef=useRef(.75);
 const [error,setError]=useState("");
 const [hint,setHint]=useState("Posicione a câmera de acordo com o exercício.");
 const [repCount,setRepCount]=useState(0);
 const [series,setSeries]=useState(1);
 const [left,setLeft]=useState(0);
 const [tracked,setTracked]=useState(false);
 const [saved,setSaved]=useState<CoachSession|null>(null);
 const [saveError,setSaveError]=useState(false);
 const [aspect,setAspect]=useState("4 / 3");
 const [portalReady,setPortalReady]=useState(false);
 const [elapsed,setElapsed]=useState(0);
 const [spoken,setSpoken]=useState("Vamos manter o movimento confortável.");
 const [voiceAvailable,setVoiceAvailable]=useState(false); const voiceAvailableRef=useRef(false);voiceAvailableRef.current=voiceAvailable;
 const [speaking,setSpeaking]=useState(false); const speechRun=useRef(0),speakingRef=useRef(false);
 const [micStatus,setMicStatus]=useState<"checking"|"ready"|"unavailable">("checking");
 const [listening,setListening]=useState(false);
 const [micPending,setMicPending]=useState(false);
 const [micMessage,setMicMessage]=useState("");
 const [lastQuestion,setLastQuestion]=useState("");
 const [completedExercises,setCompletedExercises]=useState<CoachSession[]>([]);
 const dialog=useRef<HTMLDivElement>(null),closeButton=useRef<HTMLButtonElement>(null);
 const mic=useRef<LocalRecognition|null>(null),micGeneration=useRef(0),listeningRef=useRef(false),restPrompted=useRef(false),lastTrackReminder=useRef(0),lastNoTrack=useRef(0);
 const dialogueRef=useRef<(intent:CoachIntent)=>void>(()=>{});
 const screenActions=useRef<{pause:()=>void;close:()=>void}>({pause:()=>{},close:()=>{}});

 const video=useRef<HTMLVideoElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const stream=useRef<MediaStream|null>(null),model=useRef<PoseLandmarker|null>(null),frame=useRef(0),generation=useRef(0);
 const stageRef=useRef<Stage>("setup"),voiceRef=useRef(true),rep=useRef(freshRepState()),session=useRef<CoachSession|null>(null),index=useRef(1),restUntil=useRef(0),pausedFrom=useRef<"active"|"rest">("active"),restRemaining=useRef(0);
 const liveProfile=useRef(profile),goal=useRef(targets),lastMessage=useRef(""),hintSince=useRef(0),lastSpoken=useRef(0),lastFrame=useRef(0),lastVideo=useRef(-1);
 const persist=useRef(onSave);persist.current=onSave;
 function state(s:Stage){stageRef.current=s;setStage(s);}
 function say(text:string,priority=true){if(example){setSpoken(text);return;}if(!priority&&(speakingRef.current||listeningRef.current))return;setSpoken(text);if(!listeningRef.current){const run=++speechRun.current;speakingRef.current=false;setSpeaking(false);speak(text,voiceRef.current,v=>{if(speechRun.current===run){speakingRef.current=v;setSpeaking(v);}},volumeRef.current);}}
 function stopListening(){micGeneration.current++;const current=mic.current;mic.current=null;listeningRef.current=false;setMicPending(false);setListening(false);try{current?.abort();}catch{}}
 function feedback(kind:Parameters<typeof playHealthFeedback>[0]){if(!speakingRef.current&&!listeningRef.current)playHealthFeedback(kind);}
 function userFeedback(kind:Parameters<typeof playHealthFeedback>[0]){feedback(kind);}
 useEffect(()=>{
  setPortalReady(true);feedback("open");
  const previous=document.activeElement as HTMLElement|null, overflow=document.body.style.overflow;
  document.body.style.overflow="hidden";
  const f=window.setTimeout(()=>closeButton.current?.focus(),80);
  const key=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){event.preventDefault();if(stageRef.current==="active"||stageRef.current==="rest"){screenActions.current.pause();}else if(stageRef.current==="setup"||stageRef.current==="done"||stageRef.current==="error"||stageRef.current==="loading"){screenActions.current.close();}return;}
   if(event.key!=="Tab"||!dialog.current)return;
   const items=Array.from(dialog.current.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]')).filter(e=>e.getClientRects().length>0);
   const a=items[0],b=items[items.length-1];if(!a||!b)return;
   if(event.shiftKey&&document.activeElement===a){event.preventDefault();b.focus();}
   else if(!event.shiftKey&&document.activeElement===b){event.preventDefault();a.focus();}
  };
  document.addEventListener("keydown",key);
  const checkVoices=()=>{if("speechSynthesis" in window)setVoiceAvailable(window.speechSynthesis.getVoices().some(v=>v.localService&&v.lang.toLowerCase().startsWith("pt")));};
  checkVoices();window.speechSynthesis?.addEventListener("voiceschanged",checkVoices);
  let mounted=true;
  (async()=>{if(example){setMicStatus("unavailable");return;}try{const ctor=localRecognitionConstructor();const available=ctor?.available;if(!ctor||typeof available!=="function"||!("processLocally" in new ctor())){if(mounted)setMicStatus("unavailable");return;}const result=await ctor.available!({langs:["pt-BR"],processLocally:true});if(mounted)setMicStatus(result==="available"?"ready":"unavailable");}catch{if(mounted)setMicStatus("unavailable");}})();
  return()=>{mounted=false;window.clearTimeout(f);document.body.style.overflow=overflow;document.removeEventListener("keydown",key);window.speechSynthesis?.removeEventListener("voiceschanged",checkVoices);try{previous?.focus({preventScroll:true});}catch{}};
 },[]);
 useEffect(()=>{if(stage!=="active"&&stage!=="rest")return;let last=performance.now();const t=window.setInterval(()=>{const now=performance.now(),seconds=Math.floor((now-last)/1000);if(seconds>0){last+=seconds*1000;setElapsed(v=>v+seconds);}},250);return()=>window.clearInterval(t);},[stage]);

 function release(){
  generation.current++;speechRun.current++;speakingRef.current=false;cancelAnimationFrame(frame.current);
  micGeneration.current++;try{mic.current?.abort();}catch{}mic.current=null;listeningRef.current=false;
  stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;
  if(video.current)video.current.srcObject=null;
  try{model.current?.close();}catch{} model.current=null;
  if(typeof window!=="undefined"&&"speechSynthesis" in window)window.speechSynthesis.cancel();
 }
 useEffect(()=>()=>{let s=session.current;if(s&&!s.finished){if(rep.current.reps>0&&stageRef.current!=="rest"&&!(stageRef.current==="paused"&&pausedFrom.current==="rest"))s=setResult(s,index.current,rep.current.reps,true);else s={...s,finished:true};if(s.sets.length)persist.current(s);}release();},[]);
 useEffect(()=>{
  const handler=()=>{if(document.hidden){if(listeningRef.current)stopListening();if(stageRef.current==="active"||stageRef.current==="rest")pause();}};
  document.addEventListener("visibilitychange",handler);
  return ()=>document.removeEventListener("visibilitychange",handler);
 },[]);
 function record(s:CoachSession){session.current=s;setSaved(s);const ok=persist.current(s);setSaveError(!ok);if(s.finished&&s.sets.length&&ok)setCompletedExercises(previous=>upsertLocal(previous,s));return ok;}
 function upsertLocal(previous:CoachSession[],s:CoachSession){return [...previous.filter(x=>x.id!==s.id),s];}
 function finish(){
  const active=session.current;
  let ok=true;
  if(active){
   const next=rep.current.reps>0&&stageRef.current!=="rest"&&!(stageRef.current==="paused"&&pausedFrom.current==="rest")
    ?setResult(active,index.current,rep.current.reps,true):{...active,finished:true};
   if(next.sets.length)ok=record(next);else{session.current=next;setSaved(next);}
  }
  stopListening();setSpeaking(false);release();state("done");setHint(ok?"Treino encerrado. As séries registradas estão no histórico.":"Treino encerrado. Tente salvar seu registro novamente.");
  say(ok?(active?.sets.length||rep.current.reps>0?"Sessão encerrada. Confira os registros de hoje. Bom trabalho!":"Sessão encerrada sem repetições confirmadas."): "O registro ainda não foi salvo. Tente novamente na tela.");
  return ok;
 }
 function nextSet(){
  if(stageRef.current!=="rest"||index.current>=goal.current.sets)return;
  feedback("select");
  index.current++;setSeries(index.current);rep.current=freshRepState();setRepCount(0);lastMessage.current="";restPrompted.current=false;lastNoTrack.current=0;state("active");
  setHint("Comece na posição inicial confortável.");say(`Vamos à série ${index.current} de ${goal.current.sets}. Comece quando estiver confortável.`);
 }
 function setCompleted(){
  if(!session.current)return;
  const updated=setResult(session.current,index.current,rep.current.reps);
  const ok=record(updated);if(ok&&(!voiceRef.current||!voiceAvailableRef.current))feedback("complete");
  if(updated.finished){stopListening();setSpeaking(false);release();state("done");setHint("Séries concluídas. Bom trabalho!");say(`Você concluiu as ${goal.current.sets} séries. Muito bem! Confira seu registro ou escolha o próximo exercício.`);return;}
  restPrompted.current=false;restUntil.current=performance.now()+goal.current.rest*1000;setLeft(goal.current.rest);state("rest");
  setHint("Descanse. A próxima série começa após o intervalo.");say(`Série ${index.current} concluída. Você registrou ${rep.current.reps} repetições. Descanse por ${goal.current.rest} segundos.`);
 }
 function draw(points:Landmark[]){
  const c=canvas.current,v=video.current;if(!c||!v)return;const w=v.videoWidth,h=v.videoHeight;if(!w||!h)return;
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  const ctx=c.getContext("2d");if(!ctx)return;ctx.clearRect(0,0,w,h);ctx.lineWidth=Math.max(2,w/220);ctx.lineCap="round";ctx.strokeStyle="#8ee5c0";ctx.fillStyle="#f2fff9";
  for(const [a,b] of POSE_CONNECTIONS){if(!visible(points[a])||!visible(points[b]))continue;ctx.beginPath();ctx.moveTo(points[a].x*w,points[a].y*h);ctx.lineTo(points[b].x*w,points[b].y*h);ctx.stroke();}
  for(const i of new Set(POSE_CONNECTIONS.flat())){const p=points[i];if(!visible(p))continue;ctx.beginPath();ctx.arc(p.x*w,p.y*h,Math.max(3,w/160),0,Math.PI*2);ctx.fill();}
 }
 function loop(now:number){
  const current=stageRef.current;if(current==="done"||current==="error"||current==="setup")return;
  if(current==="rest"){
   const remaining=Math.max(0,Math.ceil((restUntil.current-now)/1000));setLeft(remaining);
   if(remaining===0)nextSet();
   else if(remaining<=5&&!restPrompted.current){restPrompted.current=true;say("Faltam cinco segundos de descanso. Se precisar, pause e descanse mais.");}
  }
  const v=video.current,m=model.current;
  if(v&&m&&v.readyState>=2&&now-lastFrame.current>=83&&v.currentTime!==lastVideo.current&&(stageRef.current==="active"||stageRef.current==="rest")){
   lastFrame.current=now;lastVideo.current=v.currentTime;
   try{
    const result=m.detectForVideo(v,now);const points=result.landmarks[0]??[];draw(points);
    const obs=observePose(liveProfile.current.kind,points,result.worldLandmarks[0]??[],v.videoWidth/Math.max(1,v.videoHeight));
    setTracked(Boolean(obs));
    if(obs)lastNoTrack.current=0;
    else if(stageRef.current==="active"){
     if(!lastNoTrack.current)lastNoTrack.current=now;
     if(now-lastNoTrack.current>3500&&now-lastTrackReminder.current>15000&&now-lastSpoken.current>6000){
      say("Ainda não vejo os pontos do movimento. Ajuste a posição da câmera e tente quando estiver confortável.");lastTrackReminder.current=now;lastSpoken.current=now;
     }
    }
    if(stageRef.current==="active"){
     const outcome=advanceRep(rep.current,obs,liveProfile.current,now);rep.current=outcome.state;
     const msg=outcome.hint??"Movimento detectado. Continue com controle.";
     if(msg!==lastMessage.current){lastMessage.current=msg;hintSince.current=now;setHint(msg);}
     if(outcome.counted){
      setRepCount(rep.current.reps);
      if(rep.current.reps<goal.current.reps&&(!voiceRef.current||!voiceAvailableRef.current))feedback("tap");
      if(rep.current.reps>=goal.current.reps){setCompleted();}
      else if(rep.current.reps===Math.ceil(goal.current.reps/2)){say("Metade da série. Muito bem, mantenha seu ritmo.");lastSpoken.current=now;}
      else if(goal.current.reps-rep.current.reps===2){say("Faltam duas, se estiver confortável.");lastSpoken.current=now;}
      else if(now-lastSpoken.current>1500){say(String(rep.current.reps),false);lastSpoken.current=now;}
     }else if(outcome.hint&&obs&&now-lastSpoken.current>6500&&now-hintSince.current>850&&/alinhamento|sincronia|diferença entre|cotovelo/.test(outcome.hint)){say(outcome.hint);lastSpoken.current=now;}
    }
   }catch{finish();setHint("A análise foi interrompida. O registro disponível foi preservado.");return;}
  }
  if(!["done","error","setup"].includes(stageRef.current))frame.current=requestAnimationFrame(loop);
 }
 async function start(){
  if(unsupported)return;
  if(example){
   const preview:CoachSession={id:"example-preview-"+Date.now(),date:todayLocalISO(),exercise:profile.name,category:initialCategory??profile.category,targets:{sets:targets.sets,reps:targets.reps},sets:Array.from({length:targets.sets},(_,i)=>({number:i+1,reps:targets.reps,completed:true})),finished:true};
   setSaved(preview);setCompletedExercises(previous=>upsertLocal(previous,preview));setElapsed(245);setSeries(targets.sets);setRepCount(targets.reps);setSpoken("Sessão fictícia concluída. Nenhuma câmera ou microfone foi ativado.");setHint("Demonstração do registro automático, sem detectar movimentos reais.");state("done");feedback("success");return;
  }
  if(!navigator.mediaDevices?.getUserMedia){stopListening();setSpeaking(false);setError("Este navegador não disponibiliza câmera segura.");state("error");return;}
  stopListening();setSpeaking(false);release(); const current=++generation.current;setError("");setSaveError(false);state("loading");setHint("Ativando câmera e carregando a análise local.");
  liveProfile.current=profile;goal.current=targets;
  try{
   const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:camera},width:{ideal:960},height:{ideal:720}}});
   if(current!==generation.current){media.getTracks().forEach(t=>t.stop());return;}
   stream.current=media;media.getVideoTracks().forEach(track=>track.addEventListener("ended",()=>{if(current===generation.current){if(session.current)finish();else{stopListening();setSpeaking(false);release();state("error");setError("A câmera foi desconectada.");}}},{once:true}));const v=video.current;if(!v)throw new Error("A visualização da câmera não está disponível.");
   v.srcObject=media;await v.play();if(v.videoWidth&&v.videoHeight)setAspect(v.videoWidth+" / "+v.videoHeight);
   const [{FilesetResolver,PoseLandmarker},modelBytes]=await Promise.all([import("@mediapipe/tasks-vision"),loadModel()]);
   const files=await FilesetResolver.forVisionTasks("/pose-coach/wasm");
   const options={baseOptions:{modelAssetBuffer:modelBytes,delegate:"GPU" as const},runningMode:"VIDEO" as const,numPoses:1,minPoseDetectionConfidence:.6,minPosePresenceConfidence:.6,minTrackingConfidence:.6};
   let detector:PoseLandmarker;
   try{detector=await PoseLandmarker.createFromOptions(files,options);}catch{detector=await PoseLandmarker.createFromOptions(files,{...options,baseOptions:{modelAssetBuffer:modelBytes,delegate:"CPU"}});}
   if(current!==generation.current){detector.close();return;}
   model.current=detector;session.current={id:crypto.randomUUID(),date:todayLocalISO(),exercise:profile.name,category:initialCategory&&((initialPlan?.some(e=>e.name===profile.name))||!initialPlan&&profile.name===initialExercise)?initialCategory:profile.category,targets:{sets:targets.sets,reps:targets.reps},sets:[],finished:false};
   index.current=1;setElapsed(0);restPrompted.current=false;lastNoTrack.current=0;lastTrackReminder.current=0;rep.current=freshRepState();lastFrame.current=0;lastVideo.current=-1;lastMessage.current="";setSaved(null);setSeries(1);setRepCount(0);setTracked(false);lastSpoken.current=0;
   state("active");setHint("Enquadre seu corpo e comece quando estiver confortável.");say(`Vamos começar ${profile.name}. São ${targets.sets} séries de ${targets.reps} repetições. Faça no seu ritmo.`);frame.current=requestAnimationFrame(loop);
  }catch(e){
   if(current!==generation.current)return;
   stopListening();setSpeaking(false);release();state("error");setError(e instanceof DOMException&&e.name==="NotAllowedError"?"Permissão de câmera negada. Você pode liberar no navegador e tentar novamente.":"Não consegui iniciar a câmera ou o modelo neste aparelho. Tente novamente ou use o registro manual.");
  }
 }
 function pause(){
  if(stageRef.current!=="active"&&stageRef.current!=="rest")return;
  feedback("select");
  pausedFrom.current=stageRef.current;
  if(stageRef.current==="rest")restRemaining.current=Math.max(0,restUntil.current-performance.now());
  rep.current=freshRepState(rep.current.reps);state("paused");setHint("Pausado. Retome quando estiver pronta.");
  if("speechSynthesis" in window)window.speechSynthesis.cancel();
  say("Pausa registrada. Respire com calma e retome quando estiver confortável.");
 }
 function resume(){
  if(stageRef.current!=="paused")return;feedback("select");
  if(pausedFrom.current==="rest"){restUntil.current=performance.now()+restRemaining.current;state("rest");}
  else{rep.current=freshRepState(rep.current.reps);state("active");}
  say("Vamos continuar, sem pressa.");
 }
 function close(){stopListening();if(session.current&&!session.current.finished){if(!finish())return;}else if(saveError&&session.current?.sets.length){if(!record(session.current))return;}else release();release();feedback("close");onClose();}
 function changeExercise(kind:string){const p=COACH_PROFILES.find(x=>x.kind===kind);if(!p)return;feedback("select");stopListening();setSpeaking(false);release();session.current=null;setUnsupported(null);setProfile(p);setTargets(validTargets((initialPlan??readPlans(storage).find(x=>x.id===p.category)?.exercises)?.find(e=>e.name===p.name),p));setSaved(null);setError("");setSaveError(false);setElapsed(0);setRepCount(0);setSeries(1);setLeft(0);setTracked(false);setLastQuestion("");state("setup");setHint("Posicione a câmera de acordo com o exercício.");setSpoken(`Próximo exercício: ${p.name}. Quando estiver pronta, ative a câmera.`);}
 function answerIntent(intent:CoachIntent){
  if(intent!=="pause"&&intent!=="resume"&&intent!=="next")feedback("tap");
  if(unsupported){setLastQuestion("Como posso registrar este exercício?");say(`${unsupported} ainda não possui contagem pela câmera. Use o registro manual ou escolha um exercício compatível.`);return;}
  switch(intent){
   case "repeat":setLastQuestion("Pode repetir a orientação?");say(stageRef.current==="setup"?profile.camera:hint);break;
   case "remaining":setLastQuestion("Quanto falta?");say(remainingCue(targets,series,repCount,stageRef.current));break;
   case "status":setLastQuestion("Como estou indo?");say(statusCue(tracked,stageRef.current,hint));break;
   case "pause":setLastQuestion("Preciso de uma pausa.");if(stageRef.current==="active"||stageRef.current==="rest")pause();else say("Não estamos contando movimentos agora.");break;
   case "resume":setLastQuestion("Podemos continuar?");if(stageRef.current==="paused")resume();else say("Continue quando estiver confortável.");break;
   case "next":setLastQuestion("Próxima série.");if(stageRef.current==="rest")nextSet();else say("O próximo intervalo fica disponível após a série atual.");break;
   default:setLastQuestion("Pedi ajuda.");say("Posso repetir a orientação, informar quanto falta, dizer quais pontos vejo, pausar ou retomar. Para uma dúvida de técnica ou dor, procure orientação profissional.");break;
  }
 }
 dialogueRef.current=answerIntent;screenActions.current={pause,close};
 function selectSetupProfile(kind:string){const p=COACH_PROFILES.find(x=>x.kind===kind);if(!p)return;feedback("select");setUnsupported(null);setProfile(p);setTargets(validTargets((initialPlan??readPlans(storage).find(x=>x.id===p.category)?.exercises)?.find(e=>e.name===p.name),p));setSpoken(`Exercício selecionado: ${p.name}. ${p.camera}`);}
 function manualExercise(name:string){if(saveError)return;release();onClose();onManualExercise?.(name);}
 async function listen(){
  if(example){setMicMessage("Microfone desativado no modo exemplo.");return;}
  if(listeningRef.current){stopListening();return;}
  if(micStatus!=="ready")return;
  const attempt=++micGeneration.current;
  try{
   const Ctor=localRecognitionConstructor();if(!Ctor?.available||await Ctor.available({langs:["pt-BR"],processLocally:true})!=="available")throw new Error("Sem reconhecimento local.");
   if(attempt!==micGeneration.current)return;
   const recognition=new Ctor();if(!("processLocally" in recognition))throw new Error("Sem modo local.");
   recognition.processLocally=true;if(recognition.processLocally!==true)throw new Error("Sem modo local.");
   recognition.lang="pt-BR";recognition.continuous=false;recognition.interimResults=false;
   mic.current=recognition;listeningRef.current=true;setListening(false);setMicPending(true);setMicMessage("Preparando microfone local…");
   recognition.onaudiostart=()=>{if(mic.current!==recognition)return;setMicPending(false);setListening(true);setMicMessage("Ouvindo uma pergunta no aparelho…");};
   speechRun.current++;speakingRef.current=false;setSpeaking(false);window.speechSynthesis?.cancel();
   recognition.onresult=event=>{if(mic.current!==recognition)return;mic.current=null;listeningRef.current=false;setMicPending(false);setListening(false);setMicMessage("");const input=event.results[0]?.[0]?.transcript??"";dialogueRef.current(parseCoachIntent(input));};
   recognition.onerror=()=>{if(mic.current!==recognition)return;mic.current=null;listeningRef.current=false;setMicPending(false);setListening(false);setMicMessage("Não consegui ouvir. Você pode usar os atalhos abaixo.");};
   recognition.onend=()=>{if(mic.current===recognition){mic.current=null;listeningRef.current=false;setMicPending(false);setListening(false);setMicMessage("");}};
   if(!example)recognition.start();
  }catch{if(attempt!==micGeneration.current)return;stopListening();setMicStatus("unavailable");setMicMessage("O reconhecimento local não está disponível neste aparelho. Use os controles.");}
 }
 const running=["loading","active","rest","paused"].includes(stage);
 const configured=!running&&stage!=="done";
 const recorded=saved?.sets??[];
 const finishedSets=recorded.filter(s=>s.completed).length;
 const recordedReps=recorded.reduce((n,s)=>n+s.reps,0);
 const liveReps=stage==="active"||stage==="paused"&&pausedFrom.current==="active"?repCount:0;
 const totalCurrentReps=recordedReps+liveReps;
 const stateLabel=example?"MODO EXEMPLO":stage==="active"?"ACOMPANHANDO":stage==="rest"?"DESCANSO":stage==="paused"?"PAUSADO":stage==="done"?"SESSÃO ENCERRADA":stage==="loading"?"PREPARANDO":"PREPARAÇÃO";
 const fallbackPlans=readPlans(storage);
 const currentPlan=initialPlan??(fallbackPlans.find(p=>p.id===profile.category&&p.exercises.some(e=>e.name===profile.name))??fallbackPlans.find(p=>p.exercises.some(e=>e.name===profile.name)))?.exercises??[];
 const displayName=unsupported??profile.name;
 const planIndex=currentPlan.findIndex(e=>e.name===displayName);
 const nextItem=planIndex>=0?currentPlan.slice(planIndex+1).find(e=>!completedExercises.some(s=>s.exercise===e.name)):undefined;
 const nextProfile=nextItem?COACH_PROFILES.find(p=>p.name===nextItem.name):undefined;
 const availableReps=stage==="rest"?targets.reps:repCount;
 const orbMode=speaking?"speaking":listening?"listening":"idle";
 const displayPercent=stage==="done"?(targets.sets?finishedSets/targets.sets:0):stage==="rest"?Math.max(0,Math.min(1,left/Math.max(1,targets.rest))):(targets.reps?Math.min(1,availableReps/targets.reps):0);
 if(!portalReady)return null;
 return createPortal(<div className={styles.immersive} role="dialog" aria-modal="true" aria-label="Sessão de treino ao vivo" ref={dialog}>
 <section className={`${styles.shell} ${styles.focusShell}`} aria-label="Personal IA" data-stage={stage}>
  <header className={styles.focusHeader}><button type="button" ref={closeButton} className={styles.r9Back} aria-label="Fechar personal" onClick={close}><ArrowLeft size={22}/> Sessão de treino</button><div className={styles.r9PlanProgress}><span>{planIndex>=0?String(planIndex+1).padStart(2,"0")+"/"+String(currentPlan.length).padStart(2,"0")+" exercícios":stateLabel}</span><div aria-label="Sequência da ficha">{currentPlan.map((item,i)=><b key={item.name+i} data-current={i<=planIndex}/>)}</div></div></header>
  <div className={styles.focusTitle}><h2>{displayName}</h2><span className={styles.r9State}>{stateLabel} · {clockLabel(elapsed)}</span></div>
  <div className={styles.focusGrid}>
   <main className={styles.videoColumn}>
    <div className={styles.cameraBox} data-stage={stage} style={{aspectRatio:aspect}}>
     <video ref={video} muted playsInline autoPlay className={camera==="user"?styles.mirror:""}/>
     <canvas ref={canvas} className={camera==="user"?styles.mirror:""} aria-hidden/>
     {!running&&example&&<div className={styles.exampleCamera}><img src={catalogItem(displayName)?.motion==="squat"?"/health/exercises/approved-live-squat.webp":exercisePhoto(catalogItem(displayName)?.motion??"squat")} alt="Imagem editorial de exemplo; não é câmera real"/><span><CameraOff size={15}/> Exemplo de câmera · imagem ilustrativa</span></div>}
     {!running&&!example&&<div className={styles.cameraEmpty}><div className={styles.cameraLens} aria-hidden="true"><i/><i/><i/><span><CameraOff size={35}/></span></div><strong>Câmera desligada</strong><small>{stage==="done"?"Seu registro permanece abaixo.":"Somente você decide quando ativar."}</small></div>}
     {stage==="loading"&&<div className={styles.cameraEmpty}><div className={styles.cameraLens} data-loading="true" aria-hidden="true"><i/><i/><i/><span><ScanLine size={35}/></span></div><strong>Preparando análise local</strong><small>Pode levar alguns segundos na primeira vez.</small></div>}
     {["active","rest","paused"].includes(stage)&&<><span className={styles.liveBadge}><i className={tracked?styles.greenDot:styles.amberDot}/>{stage==="rest"?"DESCANSO":stage==="paused"?"PAUSADO":tracked?"MOVIMENTO DETECTADO":"AJUSTE O ENQUADRAMENTO"}</span><div className={styles.cameraCorners} aria-hidden/></>}
     {["active","rest","paused"].includes(stage)&&<div className={styles.cameraCount}><div><span>SÉRIE</span><strong key={series} className={styles.counterTick}>{series}<i>/{targets.sets}</i></strong></div><div className={styles.cameraRep}><span>{stage==="rest"?"DESCANSO":"REPETIÇÕES"}</span><strong key={stage==="rest"?"rest":repCount} className={stage==="rest"?"":styles.counterTick}>{stage==="rest"?clockLabel(left):repCount}<i>{stage!=="rest"?`/${targets.reps}`:""}</i></strong></div></div>}
    </div>
    <div className={styles.workoutLedger} aria-label="Ficha de treino preenchida ao vivo">
     <div className={styles.ledgerRows} role="table" aria-label="Séries e repetições"><div className={styles.ledgerRowHead} role="row"><span role="columnheader">Série</span><span role="columnheader">Repetições</span><span role="columnheader">Estado</span></div>
      {Array.from({length:targets.sets},(_,i)=>{const n=i+1,logged=recorded.find(s=>s.number===n),current=!logged&&running&&stage!=="loading"&&series===n;const state=logged?.completed?"done":logged?"partial":current?"current":"waiting";const count=logged?logged.reps:current?repCount:null;return <div key={n} role="row" className={styles.ledgerRow} data-status={state}><span role="cell" className={styles.setName}>{n}</span><span role="cell" className={styles.r9RepBox}><strong key={count??"empty"} className={current&&count!==null?styles.counterTick:undefined}>{count===null?"—":count}</strong><small> / {targets.reps}</small></span><span role="cell" className={styles.setStatus}>{logged?.completed?<><CheckCircle2 size={19}/><span>{saveError?"A salvar":"Concluída"}</span></>:logged?<><Activity size={18}/><span>Parcial</span></>:current?<><span className={styles.sessionLight}/><span>{stage==="paused"?"Pausada":"Em andamento"}</span></>:<><span className={styles.waitDot}/><span>Pendente</span></>}</span></div>;})}
     </div>
     <div className={styles.ledgerFoot}><span>{finishedSets}/{targets.sets} séries registradas</span><span>{saveError?"Registro pendente":"Detectadas / meta"}</span></div>
    </div>
   </main>
   <aside className={styles.coachColumn} aria-label="Conversa e controles">
    <div className={styles.dialogueCard}><div className={styles.voiceInstrument} data-mode={orbMode}><div className={styles.personalPortrait}><img src="/health/exercises/approved-personal.webp" alt="Avatar ilustrativo do Personal"/><span data-speaking={speaking||listening}/></div><strong>Personal</strong><div className={styles.orbWave} data-active={speaking||listening} aria-hidden="true">{Array.from({length:29},(_,i)=><b key={i} style={{"--wave-delay":`${i*.043}s`,"--wave-size":`${[5,8,17,7,24,11,15,32,19,28,43,25,40,21,31,15,21,25,11,16,7,12,5][i%23]}px`} as React.CSSProperties}/>)}</div></div>
     {lastQuestion&&<div className={styles.questionBubble}>{lastQuestion}</div>}
     <div className={styles.speechBubble} role="status"><p>{spoken}</p></div>
     <div className={styles.r9VoiceControls}><button type="button" title="Perguntar por voz" aria-label="Perguntar por voz" disabled={micStatus!=="ready"} onClick={()=>{if(!listeningRef.current)userFeedback("tap");void listen()}} aria-pressed={listening||micPending}>{listening||micPending?<MicOff size={26}/>:<Mic size={26}/>}</button><button type="button" title={stage==="paused"?"Retomar":"Pausar"} className={styles.r9VoicePause} disabled={!running||stage==="loading"} onClick={stage==="paused"?resume:pause}>{stage==="paused"?<Play size={30}/>:<Pause size={30} fill="currentColor"/>}</button><button type="button" title={voice?"Desativar voz":"Ativar voz"} aria-label={voice?"Desativar voz":"Ativar voz"} aria-pressed={voice} onClick={()=>{const next=!voice;voiceRef.current=next;setVoice(next);if(!next&&"speechSynthesis" in window){speechRun.current++;speakingRef.current=false;setSpeaking(false);window.speechSynthesis.cancel();}else if(next)say("Voz ativada.")}}>{voice?<Volume2 size={26}/>:<VolumeX size={26}/>}</button></div>
     <label className={styles.r9Volume}><Volume2 size={17}/><input type="range" aria-label="Volume da voz" min="0" max="1" step=".05" value={voiceVolume} onChange={e=>{const n=Number(e.target.value);setVoiceVolume(n);volumeRef.current=n}}/><Volume2 size={21}/></label>
     <details className={styles.r9More}><summary>Mais orientações</summary><div className={styles.dialogueActions}><button type="button" onClick={()=>answerIntent("repeat")}><RotateCcw size={18}/><span>Repetir instrução</span></button><button type="button" onClick={()=>answerIntent("remaining")}><Target size={18}/><span>Quanto falta?</span></button><button type="button" onClick={()=>answerIntent("status")}><Activity size={18}/><span>Como estou indo?</span></button><button type="button" onClick={()=>answerIntent(stage==="paused"?"resume":"pause")}>{stage==="paused"?<Play size={18}/>:<Pause size={18}/>}<span>{stage==="paused"?"Continuar":"Preciso de pausa"}</span></button></div>{!configured&&stage!=="loading"&&<p>{hint}</p>}{micStatus!=="ready"&&<small>Reconhecimento de voz local indisponível; use os atalhos.</small>}{!voiceAvailable&&<small>Sem voz portuguesa instalada; orientação em texto.</small>}{micMessage&&<p role="status">{micMessage}</p>}</details>
    </div>
    <div className={styles.control}>
     <div className={styles.r9Timer}><span>{configured?"Intervalo planejado":stage==="rest"||stage==="paused"&&pausedFrom.current==="rest"?"Intervalo":"Intervalo"}</span><strong>{configured?clockLabel(targets.rest):stage==="rest"||stage==="paused"&&pausedFrom.current==="rest"?clockLabel(left):"00:00"}</strong><small>{configured?"Antes de iniciar":stage==="rest"?"Descanso em andamento":stage==="paused"?"Pausado":"Aguardando intervalo"}</small></div>
     {configured?<>{unsupported?<button type="button" className={styles.primary} onClick={()=>manualExercise(unsupported)}>Registrar manualmente</button>:<button type="button" className={styles.primary} onClick={()=>{userFeedback("tap");void start();}}><Camera size={18}/> {example?"Ver sessão de exemplo":"Ativar câmera e iniciar"}</button>}
     <details className={styles.r9Config}><summary>Configurar treino</summary>
      <label>Exercício<select value={unsupported?"":profile.kind} onChange={e=>selectSetupProfile(e.target.value)}>{unsupported&&<option value="">{unsupported} · não compatível</option>}{COACH_PROFILES.map(p=><option key={p.kind} value={p.kind}>{p.name}</option>)}</select></label>
      <div className={styles.targets}>{(["sets","reps","rest"] as const).map((key,i)=><label key={key}>{["Séries","Reps / série","Pausa (s)"][i]}<input type="number" value={targets[key]} min={key==="rest"?0:1} max={key==="rest"?600:key==="sets"?20:999} onChange={e=>{const n=Number(e.target.value);setTargets(t=>({...t,[key]:Number.isFinite(n)?Math.max(key==="rest"?0:1,Math.min(key==="rest"?600:key==="sets"?20:999,Math.round(n))):t[key]}));}}/></label>)}</div>
      <label>Câmera<select value={camera} onChange={e=>setCamera(e.target.value as "user"|"environment")}><option value="user">Frontal</option><option value="environment">Traseira</option></select></label>
      <p className={styles.instruction}>{unsupported?"Este exercício ainda não possui acompanhamento de câmera validado. Registre pela ficha manual ou selecione outro exercício.":profile.camera+" A contagem usa apenas o movimento detectado; não force a amplitude."}</p>
      {error&&<p role="alert" className={styles.error}>{error}</p>}
      <div className={styles.setupReady}><ShieldCheck size={16}/> {unsupported?"Registro manual necessário":"A câmera só será ligada por você."}</div>
     </details></>:stage==="done"?<>
      {stage==="done"&&nextProfile&&<button type="button" className={styles.secondary} onClick={()=>changeExercise(nextProfile.kind)} disabled={saveError}>Próximo: {nextProfile.name}<ChevronRight size={17}/></button>}
      {stage==="done"&&nextItem&&!nextProfile&&<div className={styles.focusHint}><span>PRÓXIMO EXERCÍCIO · REGISTRO MANUAL</span><p>{nextItem.name} não possui acompanhamento por câmera nesta versão.</p><button type="button" className={styles.secondary} disabled={saveError} onClick={()=>manualExercise(nextItem.name)}>Registrar {nextItem.name} manualmente <ChevronRight size={16}/></button></div>}
      {stage==="done"&&<label>Escolher outro exercício<select aria-label="Próximo exercício" disabled={saveError} value="" onChange={e=>changeExercise(e.target.value)}><option value="">Selecionar exercício</option>{COACH_PROFILES.map(p=><option key={p.kind} value={p.kind}>{p.name}</option>)}</select></label>}
<button type="button" className={styles.secondary} onClick={close}>Fechar treino</button></>:stage==="loading"?<button type="button" className={styles.secondary} onClick={close}>Cancelar</button>:<>
     <button type="button" className={styles.secondary} onClick={stage==="paused"?resume:pause}>{stage==="paused"?<Play size={18}/>:<Pause size={18}/>} {stage==="paused"?"Retomar":"Pausar"}</button>
     {stage==="rest"?<button type="button" className={styles.primary} onClick={nextSet}>Próxima série <ChevronRight size={17}/></button>:<button type="button" className={styles.primary} onClick={finish}>Encerrar e salvar <CheckCircle2 size={17}/></button>}
     </>}
     {saveError&&<p role="alert" className={styles.error}>O histórico ainda não foi salvo. <button type="button" onClick={()=>session.current&&record(session.current)}>Tentar salvar</button></p>}
    </div>
     {currentPlan.length>0&&<section className={styles.sessionExercises} aria-label="Exercícios da sessão"><h3>Exercícios da sessão</h3><div>{currentPlan.map((item,i)=>{const completed=completedExercises.some(x=>x.exercise===item.name&&x.sets.filter(s=>s.completed).length===x.targets.sets);return <article key={item.name} data-current={item.name===displayName} data-completed={completed}><img loading="lazy" src={exercisePhoto(catalogItem(item.name)?.motion??"squat")} alt=""/><span>{completed?<CheckCircle2 size={14}/>:<b/>}{i+1}. {item.name}</span></article>})}</div></section>}
   </aside>
  </div>
  <footer className={styles.focusFooter}>
   <div className={styles.privacy}><ShieldCheck size={17}/><span>Vídeo analisado no próprio aparelho; não gravamos nem enviamos imagens. A análise é aproximada. Em caso de dor, tontura ou desconforto, pare.</span></div>
   {running&&stage!=="loading"&&<button type="button" className={styles.secondary} onClick={finish}>Encerrar e salvar <CheckCircle2 size={17}/></button>}
  </footer>
 </section></div>,document.body);
}
