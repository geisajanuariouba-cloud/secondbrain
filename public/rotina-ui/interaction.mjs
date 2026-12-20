let context;
const notes={click:[510],close:[405,295],pickup:[435],drop:[540,710],capture:[470,625],done:[523,659,784],error:[260],test:[523,659,784]};
export async function unlockSound(){
 if(document.visibilityState==="hidden")return false;
 const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;
 try{
  context??=new Audio();
  if(context.state==="running")return true;
  return await Promise.race([context.resume().then(()=>context.state==="running").catch(()=>false),new Promise(resolve=>setTimeout(()=>resolve(false),700))]);
 }catch{return false;}
}
export async function sound(kind,enabled){
 if(!enabled||!await unlockSound())return false;
 try{
  const now=context.currentTime+.01;
  (notes[kind]??notes.click).forEach((freq,i)=>{
   const t=now+i*.058, osc=context.createOscillator(), gain=context.createGain();
   const volume=kind==="click"?.083:kind==="pickup"?.088:kind==="close"?.063:.135;
   osc.type=kind==="done"||kind==="test"?"triangle":"sine";osc.frequency.value=freq;gain.gain.setValueAtTime(.001,t);
   gain.gain.exponentialRampToValueAtTime(volume,t+.017);gain.gain.exponentialRampToValueAtTime(.001,t+(kind==="close"?.105:.155));
   osc.connect(gain);gain.connect(context.destination);osc.start(t);osc.stop(t+(kind==="close"?.11:.16));
  });
  return true;
 }catch{return false;}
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
export function confetti(node){
 if(!node||reduced())return;
 const r=node.getBoundingClientRect(),cx=Math.max(18,Math.min(innerWidth-18,r.left+r.width/2)),cy=Math.max(18,Math.min(innerHeight-18,r.top+r.height/2));
 const colors=["#1a9d63","#3bbe72","#eab30a","#fa3f6e","#9262eb","#377cca"];
 for(let i=0;i<12;i++){
  const dot=document.createElement("i");dot.className="task-confetti";dot.setAttribute("aria-hidden","true");
  dot.style.cssText=`left:${cx}px;top:${cy}px;background:${colors[i%colors.length]};border-radius:${i%2?1:5}px`;
  document.body.append(dot);
  const a=i*Math.PI/6,d=26+(i%4)*9,x=Math.cos(a)*d,y=Math.sin(a)*d-8;
  const motion=pulse(dot,[{transform:"translate(-50%,-50%) scale(.38)",opacity:1},{offset:.63,transform:`translate(${x}px,${y}px) rotate(${80+i*17}deg)`,opacity:1},{transform:`translate(${x*1.25}px,${y+21}px) rotate(${160+i*22}deg) scale(.78)`,opacity:0}],{duration:410+i%3*30});
  if(motion)motion.finished.catch(()=>{}).finally(()=>dot.remove());else dot.remove();
 }
}
