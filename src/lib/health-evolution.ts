/** Equal, adjacent periods. These are activity records, not biological changes. */
export type EvolutionPeriod="week"|"month"|"custom";
export type DateRange={start:string;end:string;days:number};
export type EvolutionPair={a:DateRange;b:DateRange};
const DAY_MS=86400000;
const parseDay=(iso:string)=>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return null;
 const value=Date.parse(iso+"T12:00:00Z");
 return Number.isFinite(value)&&new Date(value).toISOString().slice(0,10)===iso?value:null;
};
const dateAt=(stamp:number)=>new Date(stamp).toISOString().slice(0,10);
export function evolutionPeriods(mode:EvolutionPeriod,end:string,customStart:string,today:string):EvolutionPair|null{
 const endMs=parseDay(end),todayMs=parseDay(today);
 if(endMs===null||todayMs===null||endMs>todayMs)return null;
 const begin=mode==="custom"?parseDay(customStart):endMs-(mode==="week"?6:29)*DAY_MS;
 if(begin===null||begin>endMs)return null;
 const days=(endMs-begin)/DAY_MS+1;
 const prevStart=begin-days*DAY_MS,prevEnd=begin-DAY_MS;
 const aStart=dateAt(prevStart),aEnd=dateAt(prevEnd);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(aStart)||!/^\d{4}-\d{2}-\d{2}$/.test(aEnd))return null;
 return {a:{start:aStart,end:aEnd,days},b:{start:dateAt(begin),end,days}};
}
export type MetricPair={a:number|null;b:number|null;delta:number|null};
export function recordedDifference(a:number|null,b:number|null,coverageA:number,coverageB:number,adequate=true):MetricPair{
 const clean=(n:number|null)=>typeof n==="number"&&Number.isFinite(n)&&n>=0?n:null;
 const x=clean(a),y=clean(b);
 return {a:x,b:y,delta:adequate&&coverageA>=2&&coverageB>=2&&x!==null&&y!==null?y-x:null};
}
/** Extract visible boundary pixels strictly from alpha mask; no body measurements or landmarks inferred. */
export function alphaContour(rgba:Uint8ClampedArray,w:number,h:number,thickness=2):Uint8ClampedArray|null{
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<3||h<3||rgba.length!==w*h*4)return null;
 const mask=new Uint8Array(w*h);let area=0;
 for(let i=0;i<mask.length;i++)if(rgba[4*i+3]>110){mask[i]=1;area++}
 if(area<mask.length*.015||area>mask.length*.92)return null;
 const radius=Math.min(4,Math.max(1,Math.round(thickness)));
 const result=new Uint8ClampedArray(rgba.length);let edges=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(!mask[y*w+x])continue;
  let edge=false;
  for(let dy=-radius;dy<=radius&&!edge;dy++)for(let dx=-radius;dx<=radius;dx++){
   if(dx*dx+dy*dy>radius*radius)continue;
   const a=x+dx,b=y+dy;
   if(a<0||a>=w||b<0||b>=h||!mask[b*w+a]){edge=true;break;}
  }
  if(edge){const p=4*(y*w+x);result[p]=68;result[p+1]=130;result[p+2]=236;result[p+3]=255;edges++;}
 }
 return edges?result:null;
}
const outlines=new WeakMap<Blob,Promise<Blob|null>>();
/** Local, temporary conversion of the already generated silhouette. Original image is never processed here. */
export function contourFromSilhouette(blob:Blob):Promise<Blob|null>{
 const cached=outlines.get(blob);if(cached)return cached;
 const promise=(async()=>{
  if(typeof document==="undefined")return null;
  const url=URL.createObjectURL(blob);
  try{
   const img=new Image();img.src=url;await img.decode();
   if(!img.naturalWidth||!img.naturalHeight)return null;
   const factor=Math.min(1,760/Math.max(img.naturalWidth,img.naturalHeight));
   const canvas=document.createElement("canvas");canvas.width=Math.max(3,Math.round(img.naturalWidth*factor));canvas.height=Math.max(3,Math.round(img.naturalHeight*factor));
   const ctx=canvas.getContext("2d");if(!ctx)return null;
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
   const output=alphaContour(pixels.data,canvas.width,canvas.height,Math.max(2,Math.round(canvas.height/240)));
   if(!output)return null;
   pixels.data.set(output);ctx.putImageData(pixels,0,0);
   return await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/png"));
  }catch{return null;}
  finally{URL.revokeObjectURL(url);}
 })();
 outlines.set(blob,promise);return promise;
}
