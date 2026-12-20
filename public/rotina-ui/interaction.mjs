let context;
const notes={click:[440], pickup:[415], drop:[520,690], capture:[440,585], done:[495,660,830], error:[260]};
export function sound(kind,enabled){
 if(!enabled||document.visibilityState==="hidden")return;
 const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
 try{
  context??=new Audio();
  const play=()=>{
   const now=context.currentTime;
   (notes[kind]??notes.click).forEach((freq,i)=>{
    const t=now+i*.042, osc=context.createOscillator(), gain=context.createGain();
    osc.type="sine";osc.frequency.value=freq;gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(.048,t+.014);gain.gain.exponentialRampToValueAtTime(.001,t+.105);
    osc.connect(gain);gain.connect(context.destination);osc.start(t);osc.stop(t+.11);
   });
  };
  if(context.state==="suspended")void context.resume().then(play).catch(()=>{});else play();
 }catch{/* audio is optional */}
}
export const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
export function pulse(node,frames,options={}){
 if(!node?.animate||reduced())return;
 return node.animate(frames,{duration:260,easing:"cubic-bezier(.2,.78,.3,1)",...options});
}
export function animateCount(node,from,to){
 if(!node)return;
 if(reduced()){node.textContent=to;return;}
 const begin=performance.now();
 const step=t=>{
  const p=Math.min(1,(t-begin)/460);node.textContent=Math.round(from+(to-from)*(1-(1-p)**3));
  if(p<1&&node.isConnected)requestAnimationFrame(step);
 };
 requestAnimationFrame(step);
}
