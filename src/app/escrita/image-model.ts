export const PHOTO_FORMATS=['contour','rectangle','square','rounded','circle'] as const;
export type PhotoFormat=typeof PHOTO_FORMATS[number];
export type ImageAppearance={shape:PhotoFormat;borderColor:string;borderWidth:number;backgroundColor:string;transparent:boolean};
export type PhotoPlacement={x:number;y:number;width:number;height:number;rotation:number};
export type ResponsivePlacement={desktop?:PhotoPlacement;mobile?:PhotoPlacement};
export const defaultAppearance:ImageAppearance={shape:'rectangle',borderColor:'#ffffff',borderWidth:0,backgroundColor:'#ffffff',transparent:false};
export const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
export function normalizeRotation(angle:number){if(!Number.isFinite(angle))return 0;return Math.round((((angle+180)%360+360)%360-180)*10)/10;}
export function rotationFromPointer(base:number,from:number,to:number){return normalizeRotation(base+to-from);}
export function constrainPlacement(p:PhotoPlacement):PhotoPlacement{const width=clamp(p.width,8,100),height=clamp(p.height,8,100);return {...p,width,height,x:clamp(p.x,-width*.65,100-width*.35),y:clamp(p.y,-height*.65,100-height*.35),rotation:clamp(p.rotation,-180,180)};}
export function cropBounds(a:{x:number;y:number},b:{x:number;y:number},w:number,h:number){const x=clamp(Math.floor(Math.min(a.x,b.x)),0,w-1),y=clamp(Math.floor(Math.min(a.y,b.y)),0,h-1);return {x,y,width:clamp(Math.ceil(Math.abs(b.x-a.x)),1,w-x),height:clamp(Math.ceil(Math.abs(b.y-a.y)),1,h-y)};}
// Flood only connected pixels near a sampled background colour; preserves enclosed subjects.
export function eraseConnectedBackground(pixels:Uint8ClampedArray,w:number,h:number,seeds:Array<number>,tolerance:number){const out=new Uint8ClampedArray(pixels);const seen=new Uint8Array(w*h);const queue=new Int32Array(w*h);const limit=tolerance*tolerance*3;let erased=0;
 for(const start of seeds){if(start<0||start>=w*h||seen[start]||!pixels[start*4+3])continue;const r=pixels[start*4],g=pixels[start*4+1],b=pixels[start*4+2];let head=0,tail=0;queue[tail++]=start;seen[start]=1;while(head<tail){const i=queue[head++],j=i*4;if(out[j+3]){out[j+3]=0;erased++;}const neighbors=[i%w?i-1:-1,i%w<w-1?i+1:-1,i>=w?i-w:-1,i<w*(h-1)?i+w:-1];for(const n of neighbors){if(n<0||seen[n])continue;const k=n*4;const dr=pixels[k]-r,dg=pixels[k+1]-g,db=pixels[k+2]-b;if(pixels[k+3]&&(dr*dr+dg*dg+db*db<=limit)){seen[n]=1;queue[tail++]=n;}}}}
 return {pixels:out,erased};}
