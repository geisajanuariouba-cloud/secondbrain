"use client";

import { useEffect, useRef, useState } from "react";
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { Camera, CameraOff, CheckCircle2, ChevronRight, Clock3, Dumbbell, Pause, Play, ShieldCheck, Volume2, VolumeX, X } from "lucide-react";
import { todayLocalISO } from "@/lib/date-utils";
import { COACH_PROFILES, POSE_CONNECTIONS, advanceRep, freshRepState, observePose, setResult, visible, type CoachSession, type ExerciseProfile, type Landmark } from "./pose-coach-model";
import styles from "./pose-coach.module.css";

const MODEL_SHA="59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a";
const MODEL_URL="https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
type Stage="setup"|"loading"|"active"|"paused"|"rest"|"done"|"error";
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
function speak(text:string,enabled:boolean){
 if(!enabled||typeof window==="undefined"||!("speechSynthesis" in window))return;
 try{
  const voices=window.speechSynthesis.getVoices();
  // Do not use a cloud narration service; use installed device voices when available.
  const voice=voices.find(v=>v.localService&&v.lang.toLowerCase()==="pt-br")??voices.find(v=>v.localService&&v.lang.toLowerCase().startsWith("pt"));
  if(!voice)return;
  window.speechSynthesis.cancel();
  const line=new SpeechSynthesisUtterance(text);line.lang="pt-BR";line.voice=voice;line.rate=1.04;window.speechSynthesis.speak(line);
 }catch{/* Visual cues remain available. */}
}

export function PoseCoach({onSave,onClose,initialExercise}:{onSave:(session:CoachSession)=>boolean;onClose:()=>void;initialExercise?:string}){
 const [profile,setProfile]=useState<ExerciseProfile>(()=>COACH_PROFILES.find(p=>p.name===initialExercise)??COACH_PROFILES[0]);
 const [targets,setTargets]=useState({sets:profile.sets,reps:profile.reps,rest:45});
 const [stage,setStage]=useState<Stage>("setup");
 const [camera,setCamera]=useState<"user"|"environment">("user");
 const [voice,setVoice]=useState(true);
 const [error,setError]=useState("");
 const [hint,setHint]=useState("Posicione a câmera de acordo com o exercício.");
 const [repCount,setRepCount]=useState(0);
 const [series,setSeries]=useState(1);
 const [left,setLeft]=useState(0);
 const [tracked,setTracked]=useState(false);
 const [saved,setSaved]=useState<CoachSession|null>(null);
 const [saveError,setSaveError]=useState(false);
 const [aspect,setAspect]=useState("4 / 3");
 const video=useRef<HTMLVideoElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const stream=useRef<MediaStream|null>(null),model=useRef<PoseLandmarker|null>(null),frame=useRef(0),generation=useRef(0);
 const stageRef=useRef<Stage>("setup"),voiceRef=useRef(true),rep=useRef(freshRepState()),session=useRef<CoachSession|null>(null),index=useRef(1),restUntil=useRef(0),pausedFrom=useRef<"active"|"rest">("active"),restRemaining=useRef(0);
 const liveProfile=useRef(profile),goal=useRef(targets),lastMessage=useRef(""),hintSince=useRef(0),lastSpoken=useRef(0),lastFrame=useRef(0),lastVideo=useRef(-1);
 const persist=useRef(onSave);persist.current=onSave;
 function state(s:Stage){stageRef.current=s;setStage(s);}
 function say(text:string){speak(text,voiceRef.current);}
 function release(){
  generation.current++;cancelAnimationFrame(frame.current);
  stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;
  if(video.current)video.current.srcObject=null;
  try{model.current?.close();}catch{} model.current=null;
  if(typeof window!=="undefined"&&"speechSynthesis" in window)window.speechSynthesis.cancel();
 }
 useEffect(()=>()=>{let s=session.current;if(s&&!s.finished){if(rep.current.reps>0&&stageRef.current!=="rest"&&!(stageRef.current==="paused"&&pausedFrom.current==="rest"))s=setResult(s,index.current,rep.current.reps,true);else s={...s,finished:true};if(s.sets.length)persist.current(s);}release();},[]);
 useEffect(()=>{
  const handler=()=>{if(document.hidden&&(stageRef.current==="active"||stageRef.current==="rest"))pause();};
  document.addEventListener("visibilitychange",handler);
  return ()=>document.removeEventListener("visibilitychange",handler);
 },[]);
 function record(s:CoachSession){session.current=s;setSaved(s);const ok=persist.current(s);setSaveError(!ok);return ok;}
 function finish(){
  const active=session.current;
  let ok=true;
  if(active){
   const next=rep.current.reps>0&&stageRef.current!=="rest"&&!(stageRef.current==="paused"&&pausedFrom.current==="rest")
    ?setResult(active,index.current,rep.current.reps,true):{...active,finished:true};
   if(next.sets.length)ok=record(next);
  }
  release();state("done");setHint(ok?"Treino encerrado. As séries registradas estão no histórico.":"Treino encerrado. Tente salvar seu registro novamente.");
  return ok;
 }
 function nextSet(){
  index.current++;setSeries(index.current);rep.current=freshRepState();setRepCount(0);lastMessage.current="";state("active");
  setHint("Comece na posição inicial confortável.");say("Próxima série, no seu ritmo.");
 }
 function setCompleted(){
  if(!session.current)return;
  const updated=setResult(session.current,index.current,rep.current.reps);
  record(updated);
  if(updated.finished){release();state("done");setHint("Séries concluídas. Bom trabalho!");say("Treino concluído. Muito bem!");return;}
  restUntil.current=performance.now()+goal.current.rest*1000;setLeft(goal.current.rest);state("rest");
  setHint("Descanse. A próxima série começa após o intervalo.");say("Série concluída. Hora de descansar.");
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
  }
  const v=video.current,m=model.current;
  if(v&&m&&v.readyState>=2&&now-lastFrame.current>=83&&v.currentTime!==lastVideo.current&&(stageRef.current==="active"||stageRef.current==="rest")){
   lastFrame.current=now;lastVideo.current=v.currentTime;
   try{
    const result=m.detectForVideo(v,now);const points=result.landmarks[0]??[];draw(points);
    const obs=observePose(liveProfile.current.kind,points,result.worldLandmarks[0]??[],v.videoWidth/Math.max(1,v.videoHeight));
    setTracked(Boolean(obs));
    if(stageRef.current==="active"){
     const outcome=advanceRep(rep.current,obs,liveProfile.current,now);rep.current=outcome.state;
     const msg=outcome.hint??"Movimento detectado. Continue com controle.";
     if(msg!==lastMessage.current){lastMessage.current=msg;hintSince.current=now;setHint(msg);}
     if(outcome.counted){
      setRepCount(rep.current.reps);
      if(rep.current.reps>=goal.current.reps){setCompleted();}
      else if(rep.current.reps===Math.ceil(goal.current.reps/2)){say("Metade da série. Muito bem, mantenha seu ritmo.");lastSpoken.current=now;}
      else if(goal.current.reps-rep.current.reps===2){say("Faltam duas, se estiver confortável.");lastSpoken.current=now;}
      else if(now-lastSpoken.current>1500){say(String(rep.current.reps));lastSpoken.current=now;}
     }else if(outcome.hint&&obs&&now-lastSpoken.current>6500&&now-hintSince.current>850&&/alinhamento|sincronia|diferença entre|cotovelo/.test(outcome.hint)){say(outcome.hint);lastSpoken.current=now;}
    }
   }catch{finish();setHint("A análise foi interrompida. O registro disponível foi preservado.");return;}
  }
  if(!["done","error","setup"].includes(stageRef.current))frame.current=requestAnimationFrame(loop);
 }
 async function start(){
  if(!navigator.mediaDevices?.getUserMedia){setError("Este navegador não disponibiliza câmera segura.");state("error");return;}
  release(); const current=++generation.current;setError("");setSaveError(false);state("loading");setHint("Ativando câmera e carregando a análise local.");
  liveProfile.current=profile;goal.current=targets;
  try{
   const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:camera},width:{ideal:960},height:{ideal:720}}});
   if(current!==generation.current){media.getTracks().forEach(t=>t.stop());return;}
   stream.current=media;media.getVideoTracks().forEach(track=>track.addEventListener("ended",()=>{if(current===generation.current){if(session.current)finish();else{release();state("error");setError("A câmera foi desconectada.");}}},{once:true}));const v=video.current;if(!v)throw new Error("A visualização da câmera não está disponível.");
   v.srcObject=media;await v.play();if(v.videoWidth&&v.videoHeight)setAspect(v.videoWidth+" / "+v.videoHeight);
   const [{FilesetResolver,PoseLandmarker},modelBytes]=await Promise.all([import("@mediapipe/tasks-vision"),loadModel()]);
   const files=await FilesetResolver.forVisionTasks("/pose-coach/wasm");
   const options={baseOptions:{modelAssetBuffer:modelBytes,delegate:"GPU" as const},runningMode:"VIDEO" as const,numPoses:1,minPoseDetectionConfidence:.6,minPosePresenceConfidence:.6,minTrackingConfidence:.6};
   let detector:PoseLandmarker;
   try{detector=await PoseLandmarker.createFromOptions(files,options);}catch{detector=await PoseLandmarker.createFromOptions(files,{...options,baseOptions:{modelAssetBuffer:modelBytes,delegate:"CPU"}});}
   if(current!==generation.current){detector.close();return;}
   model.current=detector;session.current={id:crypto.randomUUID(),date:todayLocalISO(),exercise:profile.name,category:profile.category,targets:{sets:targets.sets,reps:targets.reps},sets:[],finished:false};
   index.current=1;rep.current=freshRepState();lastFrame.current=0;lastVideo.current=-1;lastMessage.current="";setSaved(null);setSeries(1);setRepCount(0);setTracked(false);lastSpoken.current=0;
   state("active");setHint("Enquadre seu corpo e comece quando estiver confortável.");say("Vamos começar. No seu ritmo.");frame.current=requestAnimationFrame(loop);
  }catch(e){
   if(current!==generation.current)return;
   release();state("error");setError(e instanceof DOMException&&e.name==="NotAllowedError"?"Permissão de câmera negada. Você pode liberar no navegador e tentar novamente.":"Não consegui iniciar a câmera ou o modelo neste aparelho. Tente novamente ou use o registro manual.");
  }
 }
 function pause(){
  if(stageRef.current!=="active"&&stageRef.current!=="rest")return;
  pausedFrom.current=stageRef.current;
  if(stageRef.current==="rest")restRemaining.current=Math.max(0,restUntil.current-performance.now());
  rep.current=freshRepState(rep.current.reps);state("paused");setHint("Pausado. Retome quando estiver pronta.");
  if("speechSynthesis" in window)window.speechSynthesis.cancel();
 }
 function resume(){
  if(pausedFrom.current==="rest"){restUntil.current=performance.now()+restRemaining.current;state("rest");}
  else{rep.current=freshRepState(rep.current.reps);state("active");}
  say("Vamos continuar, sem pressa.");
 }
 function close(){if(session.current&&!session.current.finished){if(!finish())return;}else if(saveError&&session.current?.sets.length){if(!record(session.current))return;}else release();onClose();}
 const running=["loading","active","rest","paused"].includes(stage);
 return <section className={styles.shell} aria-label="Personal IA">
  <header className={styles.header}><div><span className={styles.eyebrow}><Dumbbell size={13}/> ACOMPANHAMENTO POR IA • BETA</span><h2>Personal ao vivo</h2><p>Movimento, repetições e séries em tempo real.</p></div><button type="button" className={styles.icon} aria-label="Fechar personal" onClick={close}><X size={20}/></button></header>
  <div className={styles.grid}>
   <div className={styles.cameraBox} data-stage={stage} style={{aspectRatio:aspect}}>
    <video ref={video} muted playsInline autoPlay className={camera==="user"?styles.mirror:""}/>
    <canvas ref={canvas} className={camera==="user"?styles.mirror:""} aria-hidden/>
    {!running&&<div className={styles.cameraEmpty}><CameraOff size={42}/><strong>Câmera desligada</strong><small>Somente você decide quando ativar.</small></div>}
    {stage==="loading"&&<div className={styles.cameraEmpty}><span className={styles.spinner}/><strong>Preparando análise local</strong><small>Pode levar alguns segundos na primeira vez.</small></div>}
    {["active","rest","paused"].includes(stage)&&<span className={styles.liveBadge}><i className={tracked?styles.greenDot:styles.amberDot}/>{stage==="rest"?"DESCANSO":stage==="paused"?"PAUSADO":tracked?"MOVIMENTO DETECTADO":"AJUSTE O ENQUADRAMENTO"}</span>}
   </div>
   <div className={styles.control}>
    {!running&&stage!=="done"?<>
      <label>Exercício<select value={profile.kind} onChange={e=>{const p=COACH_PROFILES.find(x=>x.kind===e.target.value)!;setProfile(p);setTargets(t=>({...t,sets:p.sets,reps:p.reps}));}}>{COACH_PROFILES.map(p=><option key={p.kind} value={p.kind}>{p.name}</option>)}</select></label>
      <div className={styles.targets}>{(["sets","reps","rest"] as const).map((key,i)=><label key={key}>{["Séries","Reps / série","Pausa (s)"][i]}<input type="number" value={targets[key]} min={key==="rest"?15:1} max={key==="rest"?300:key==="sets"?20:100} onChange={e=>{const n=Number(e.target.value);setTargets(t=>({...t,[key]:Number.isFinite(n)?Math.max(key==="rest"?15:1,Math.min(key==="rest"?300:key==="sets"?20:100,Math.round(n))):t[key]}));}}/></label>)}</div>
      <label>Câmera<select value={camera} onChange={e=>setCamera(e.target.value as "user"|"environment")}><option value="user">Frontal</option><option value="environment">Traseira</option></select></label>
      <p className={styles.instruction}>{profile.camera} A contagem usa apenas o movimento detectado; não force a amplitude.</p>
      {error&&<p role="alert" className={styles.error}>{error}</p>}
      <button type="button" className={styles.primary} onClick={start}><Camera size={18}/> Ativar câmera e iniciar</button>
    </>:<>
      <span className={styles.exercise}>{profile.name}</span>
      <div className={styles.repCounter} aria-live="polite"><strong>{repCount}</strong><span>/ {targets.reps} reps</span></div>
      <div className={styles.progress}><span style={{width:Math.min(100,repCount/targets.reps*100)+"%"}}/></div>
      <div className={styles.series}><span>Série {series} de {targets.sets}</span><span>{saved?.sets.filter(s=>s.completed).length??0} concluída(s)</span></div>
      {stage==="rest"&&<div className={styles.rest}><Clock3 size={22}/> <strong>{left}s</strong> até a próxima série<button type="button" onClick={nextSet}>Avançar <ChevronRight size={16}/></button></div>}
      <div className={styles.hint} role="status"><span>ORIENTAÇÃO</span><p>{hint}</p></div>
      {stage==="done"?<button type="button" className={styles.primary} onClick={close}><CheckCircle2 size={18}/> Fechar treino</button>:stage==="loading"?<button type="button" className={styles.secondary} onClick={close}>Cancelar</button>:<div className={styles.actions}><button type="button" className={styles.secondary} onClick={stage==="paused"?resume:pause}>{stage==="paused"?<Play size={16}/>:<Pause size={16}/>} {stage==="paused"?"Retomar":"Pausar"}</button><button type="button" className={styles.primary} onClick={finish}>Encerrar e salvar</button></div>}
    </>}
    <button type="button" className={styles.voice} aria-pressed={voice} onClick={()=>{const next=!voice;voiceRef.current=next;setVoice(next);if(!next&&"speechSynthesis" in window)window.speechSynthesis.cancel();else if(next)speak("Voz ativada.",true);}}>{voice?<Volume2 size={17}/>:<VolumeX size={17}/>} Voz {voice?"ativada":"desativada"} <small>(se disponível no aparelho)</small></button>
    {saveError&&<p role="alert" className={styles.error}>O histórico ainda não foi salvo. <button type="button" onClick={()=>session.current&&record(session.current)}>Tentar salvar</button></p>}
   </div>
  </div>
  <footer className={styles.privacy}><ShieldCheck size={17}/><span>Vídeo analisado no próprio aparelho; não gravamos nem enviamos imagens. Só as repetições e séries entram no histórico. A análise é aproximada: não substitui orientação profissional. Se sentir dor, tontura ou desconforto, pare.</span></footer>
 </section>;
}
