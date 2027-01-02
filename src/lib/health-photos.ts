/** On-device journal. No localStorage/cloud-sync keys, network uploads or body composition estimates. */
export type PhotoAngle = "frente" | "costas" | "lado";
export type HealthPhoto = {
  id: string;
  date: string;
  angle: PhotoAngle;
  notes: string;
  original: Blob;
  silhouette: Blob | null;
  createdAt: number;
};
export const PHOTO_ANGLES: {id: PhotoAngle; label: string}[] = [
  {id:"frente",label:"Frente"}, {id:"costas",label:"Costas"}, {id:"lado",label:"Lateral"},
];
const DB = "second-brain-private-progress-v1";
const STORE = "photos";
export const MAX_PHOTO_BYTES = 20 * 1024 * 1024;
const MODEL_HASH = "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a";
export function validPhotoDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(date+"T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0,10) === date;
}
export function weekOf(date: string): string {
  if (!validPhotoDate(date)) return "";
  const d = new Date(date+"T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay()+6)%7));
  return d.toISOString().slice(0,10);
}
export function orderPhotos(rows: HealthPhoto[]): HealthPhoto[] {
  return [...rows].sort((a,b)=>b.date.localeCompare(a.date) || b.createdAt-a.createdAt);
}
export function photoWeeks(rows: HealthPhoto[]) {
  const weeks = new Map<string,HealthPhoto[]>();
  for(const photo of orderPhotos(rows)){
    const week = weekOf(photo.date);
    if(!week) continue;
    if(!weeks.has(week)) weeks.set(week,[]);
    weeks.get(week)!.push(photo);
  }
  return Array.from(weeks.entries(),([date,photos])=>({date,photos}));
}
export function comparablePair(rows: HealthPhoto[], angle: PhotoAngle): [string,string] {
  const ordered=orderPhotos(rows).filter(r=>r.angle===angle);
  const latest=ordered[0];
  if(!latest)return ["",""];
  return [ordered.find(r=>r.date<latest.date)?.id??"",latest.id];
}
export function isAcceptedPhoto(file: Blob): boolean {
  return file.size>0&&file.size<=MAX_PHOTO_BYTES&&/^image\/(jpeg|png|webp|avif|heic|heif)$/i.test(file.type);
}
export function accountDbName(accountId:string){
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(accountId))throw new Error("Conta não verificada.");
  return DB+"-"+accountId.toLowerCase();
}
function openDb(accountId:string): Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    if(typeof indexedDB==="undefined"){reject(new Error("Armazenamento local indisponível."));return;}
    const request=indexedDB.open(accountDbName(accountId),1);
    request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:"id"});};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error??new Error("Não foi possível abrir o diário."));
    request.onblocked=()=>reject(new Error("O diário está ocupado em outra aba."));
  });
}
async function transaction<T>(accountId:string, mode:IDBTransactionMode, action:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  const db=await openDb(accountId);
  return new Promise<T>((resolve,reject)=>{
    let tx:IDBTransaction;
    try{tx=db.transaction(STORE,mode);}catch(err){db.close();reject(err);return;}
    let request:IDBRequest<T>;
    try{request=action(tx.objectStore(STORE));}catch(err){tx.abort();db.close();reject(err);return;}
    tx.oncomplete=()=>{db.close();resolve(request.result);};
    tx.onerror=()=>{db.close();reject(tx.error??request.error??new Error("Não foi possível concluir o registro."));};
    tx.onabort=()=>{db.close();reject(tx.error??new Error("Registro interrompido."));};
  });
}
export async function getHealthPhotos(accountId:string):Promise<HealthPhoto[]>{
  const records=await transaction<HealthPhoto[]>(accountId,"readonly",s=>s.getAll());
  // Older records may contain an empty PNG from the previous compositor.
  // Treat it as unavailable in memory only; keep original blobs and DB records untouched.
  for(let i=0;i<records.length;i++){
    const record=records[i];
    if(record.silhouette&&!(await silhouetteHasPixels(record.silhouette)))records[i]={...record,silhouette:null};
  }
  return orderPhotos(records);
}
export async function putHealthPhoto(accountId:string, photo:HealthPhoto):Promise<void>{
  if(!validPhotoDate(photo.date)||!PHOTO_ANGLES.some(a=>a.id===photo.angle)||!isAcceptedPhoto(photo.original))throw new Error("Verifique a data e o formato da foto.");
  await transaction(accountId,"readwrite",s=>s.put(photo));
}
export async function deleteHealthPhoto(accountId:string,id:string):Promise<void>{await transaction(accountId,"readwrite",s=>s.delete(id));}

/** Mask quality guard. Returns null rather than manufacturing a body when detection fails. */
export function maskBounds(values:Float32Array,width:number,height:number,threshold=.55){
  if(width<1||height<1||width*height!==values.length)return null;
  let left=width,top=height,right=-1,bottom=-1,count=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(!Number.isFinite(values[y*width+x])||values[y*width+x]<threshold)continue;
    count++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  // Only proceed for a substantial, non-full-frame outline.
  if(count<width*height*.015||count>width*height*.92||right-left<width*.06||bottom-top<height*.2)return null;
  return {left,top,right,bottom,count};
}
/** A valid derived outline must contain visible pixels; never publish an empty PNG as ready. */
export function visibleAlphaFraction(rgba:Uint8ClampedArray):number {
  if(!rgba.length||rgba.length%4)return 0;
  let visible=0;
  for(let i=3;i<rgba.length;i+=4)if(rgba[i]>100)visible++;
  return visible/(rgba.length/4);
}
async function silhouetteHasPixels(blob:Blob):Promise<boolean>{
  if(typeof document==="undefined"||!blob.size||blob.type!=="image/png")return false;
  const url=URL.createObjectURL(blob);
  try{
    const img=new Image();img.src=url;await img.decode();
    const canvas=document.createElement("canvas");canvas.width=64;canvas.height=80;
    const c=canvas.getContext("2d");if(!c)return false;
    c.drawImage(img,0,0,64,80);
    return visibleAlphaFraction(c.getImageData(0,0,64,80).data)>.015;
  }catch{return false;}
  finally{URL.revokeObjectURL(url);}
}
function toBlob(canvas:HTMLCanvasElement):Promise<Blob>{
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Não foi possível criar a silhueta.")),"image/png"));
}
/** Generate a stylized, texture-free, non-anatomical outline using only local mask pixels. */
export async function renderAnonymousMask(values:Float32Array,width:number,height:number):Promise<Blob|null>{
  const box=maskBounds(values,width,height);
  if(!box)return null;
  const mask=document.createElement("canvas");mask.width=width;mask.height=height;
  const m=mask.getContext("2d");if(!m)return null;
  const maskImage=m.createImageData(width,height);
  for(let i=0;i<values.length;i++){
    maskImage.data[i*4]=255;maskImage.data[i*4+1]=255;maskImage.data[i*4+2]=255;
    maskImage.data[i*4+3]=Math.round(Math.max(0,Math.min(1,(values[i]-.45)/.22))*255);
  }
  m.putImageData(maskImage,0,0);
  const out=document.createElement("canvas");out.width=600;out.height=760;
  const c=out.getContext("2d");if(!c)return null;
  const bw=box.right-box.left+1,bh=box.bottom-box.top+1,scale=Math.min(440/bw,625/bh);
  const dw=bw*scale,dh=bh*scale,dx=(600-dw)/2,dy=(760-dh)/2;
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
  c.drawImage(mask,box.left,box.top,bw,bh,dx,dy,dw,dh);
  c.globalCompositeOperation="source-in";
  const gradient=c.createLinearGradient(dx,dy,dx+dw,dy+dh);
  gradient.addColorStop(0,"#d9efff");gradient.addColorStop(.44,"#76b7cf");gradient.addColorStop(.76,"#367f9b");gradient.addColorStop(1,"#21485c");
  c.fillStyle=gradient;c.fillRect(0,0,600,760);
  // Source-atop clips decoration without repeatedly erasing the destination mask.
  c.globalCompositeOperation="source-atop";
  c.strokeStyle="rgba(229,250,255,.13)";c.lineWidth=1;
  // Graphic lines are decorative only; no tissue/strength or composition is inferred.
  for(let y=50;y<760;y+=16){c.beginPath();c.moveTo(0,y);c.lineTo(600,y);c.stroke();}
  c.globalCompositeOperation="source-over";
  if(visibleAlphaFraction(c.getImageData(0,0,out.width,out.height).data)<=.015)return null;
  return toBlob(out);
}
export async function photoToSilhouette(original:Blob):Promise<Blob|null>{
  if(!isAcceptedPhoto(original))throw new Error("Foto inválida ou superior a 20 MB.");
  const objectUrl=URL.createObjectURL(original);
  let img:HTMLImageElement;
  try{img=new Image();img.src=objectUrl;await img.decode();}
  finally{URL.revokeObjectURL(objectUrl);}
  // Only the selected image is decoded and copied to local memory.
  if(!img.naturalWidth||!img.naturalHeight)throw new Error("Imagem ilegível.");
  const factor=Math.min(1,960/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*factor));canvas.height=Math.max(1,Math.round(img.naturalHeight*factor));
  const ctx=canvas.getContext("2d");if(!ctx)return null;
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  // The model and WASM are served by this application. No fallback to an external provider.
  const [{FilesetResolver,PoseLandmarker},asset]=await Promise.all([
    import("@mediapipe/tasks-vision"),
    fetch("/pose-coach/pose_landmarker_lite.task",{credentials:"same-origin",signal:AbortSignal.timeout(25000)}),
  ]);
  if(!asset.ok)throw new Error("Modelo de silhueta não disponível neste dispositivo.");
  const bytes=new Uint8Array(await asset.arrayBuffer());
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(b=>b.toString(16).padStart(2,"0")).join("");
  if(hash!==MODEL_HASH)throw new Error("O modelo não pôde ser validado.");
  const files=await FilesetResolver.forVisionTasks("/pose-coach/wasm");
  const detector=await PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetBuffer:bytes,delegate:"CPU"},runningMode:"IMAGE",numPoses:1,
    outputSegmentationMasks:true,minPoseDetectionConfidence:.65,minPosePresenceConfidence:.65,
  });
  let data:{values:Float32Array;width:number;height:number}|null=null;
  try{
    detector.detect(canvas,result=>{
      const mask=result.segmentationMasks?.[0];
      if(result.landmarks.length!==1||!mask)return;
      data={values:new Float32Array(mask.getAsFloat32Array()),width:mask.width,height:mask.height};
    });
  }finally{detector.close();}
  if(!data)return null;
  const {values,width,height}=data;
  return renderAnonymousMask(values,width,height);
}
