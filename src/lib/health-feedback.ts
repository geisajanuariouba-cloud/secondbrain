"use client";
/** Local, original non-musical UX effects. No audio file, network, or background playback. */
export type HealthFeedbackKind="tap"|"select"|"success"|"water"|"complete"|"open"|"close";
const KEY="secondbrain-health-feedback-muted-v1";
let ctx:AudioContext|null=null;
let lastAt=0;
export function healthFeedbackMuted(){if(typeof window==="undefined")return false;try{return localStorage.getItem(KEY)==="1"}catch{return false}}
export function setHealthFeedbackMuted(muted:boolean){if(typeof window==="undefined")return;try{localStorage.setItem(KEY,muted?"1":"0")}catch{}window.dispatchEvent(new Event("health-feedback-change"))}
export function playHealthFeedback(kind:HealthFeedbackKind="tap"){
 if(typeof window==="undefined"||healthFeedbackMuted()||document.hidden)return;
 const now=Date.now();if(now-lastAt<65)return;lastAt=now;
 try{
  const AC=window.AudioContext??(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!AC)return;
  ctx??=new AC();const audio=ctx;if(audio.state==="suspended")void audio.resume().catch(()=>{});
  const t=audio.currentTime;
  const ping=(freq:number,end:number,duration:number,gain:number,offset=0,type:OscillatorType="sine")=>{const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,t+offset);o.frequency.exponentialRampToValueAtTime(Math.max(35,end),t+offset+duration);g.gain.setValueAtTime(.0001,t+offset);g.gain.exponentialRampToValueAtTime(gain,t+offset+.008);g.gain.exponentialRampToValueAtTime(.0001,t+offset+duration);o.connect(g).connect(audio.destination);o.start(t+offset);o.stop(t+offset+duration+.02);o.onended=()=>{o.disconnect();g.disconnect()}};
  if(kind==="tap")ping(420,180,.055,.025,0,"triangle");
  else if(kind==="select")ping(570,410,.07,.022);
  else if(kind==="open")ping(180,420,.12,.025);
  else if(kind==="close")ping(370,150,.11,.018);
  else if(kind==="water"){ping(720,190,.11,.024);ping(470,200,.08,.012,.035)}
  else if(kind==="success"){ping(510,360,.08,.026);ping(770,620,.10,.022,.065)}
  else {ping(430,290,.09,.025);ping(720,520,.12,.023,.08);ping(910,690,.14,.017,.16)}
 }catch{/* Feedback is optional and never blocks a record. */}
}
