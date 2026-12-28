import {createHash} from 'node:crypto';
// Fixed public model only. Never receives or transmits the user's image.
const URL='https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx';
const MD5='8e83ca70e441ab06c318d82300c84806';
const SIZE=4574861, HALF=Math.ceil(SIZE/2);
let modelPromise:Promise<ArrayBuffer>|undefined;
function load(){if(!modelPromise)modelPromise=(async()=>{const r=await fetch(URL,{cache:'no-store',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Model unavailable');const b=await r.arrayBuffer();if(b.byteLength!==SIZE||createHash('md5').update(Buffer.from(b)).digest('hex')!==MD5)throw Error('Unexpected model');return b;})().catch(e=>{modelPromise=undefined;throw e});return modelPromise}
export async function GET(_req:Request,{params}:{params:Promise<{part:string}>}){const {part}=await params;if(part!=='0'&&part!=='1')return new Response('Not found',{status:404});try{const b=await load();const data=part==='0'?b.slice(0,HALF):b.slice(HALF);return new Response(data,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}})}catch{return new Response('Model unavailable',{status:503})}}
