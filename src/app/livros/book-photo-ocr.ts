"use client";

import { isbnFromText, validISBN } from "./book-photo-model";

export async function readBookImage(file:File,progress:(text:string)=>void,signal:AbortSignal) {
  if(!file.type.startsWith("image/")||file.size>30*1024*1024)throw new Error("Escolha uma imagem de até 30 MB (JPG, PNG ou WebP).");
  type Detector={detect:(img:ImageBitmap)=>Promise<{rawValue:string}[]>};
  const Barcode=(window as unknown as {BarcodeDetector?:new(o:{formats:string[]})=>Detector}).BarcodeDetector;
  if(Barcode) {
    let bitmap:ImageBitmap|undefined;
    try {
      bitmap=await createImageBitmap(file);
      const results=await new Barcode({formats:["ean_13","ean_8","upc_a","upc_e"]}).detect(bitmap);
      const isbn=results.map(x=>validISBN(x.rawValue)).find(Boolean);
      if(isbn)return {isbn,text:""};
    } catch { /* Native barcode support varies; use OCR below. */ }
    finally { bitmap?.close(); }
  }
  if(signal.aborted)throw new DOMException("Cancelado","AbortError");
  // Scale images in browser memory; send neither photo nor pixel data to a provider.
  const bitmap=await createImageBitmap(file);
  const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext("2d");if(!ctx){bitmap.close();throw new Error("Não foi possível abrir a imagem.");}
  ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  progress("Preparando leitura da capa…");
  const {createWorker,PSM,OEM}=await import("tesseract.js");
  const root=window.location.origin+"/book-ocr";
  const worker=await createWorker(["por","eng"],OEM.LSTM_ONLY,{
    workerPath:root+"/worker.min.js",corePath:root+"/",langPath:root+"/",workerBlobURL:false,
    logger:m=>{if(!signal.aborted&&m.status==="recognizing text")progress("Lendo o texto da capa… "+Math.round(m.progress*100)+"%");},
  });
  const abort=()=>{void worker.terminate().catch(()=>undefined);};
  signal.addEventListener("abort",abort,{once:true});
  try{
    if(signal.aborted)throw new DOMException("Cancelado","AbortError");
    await worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT});
    const {data}=await worker.recognize(canvas);
    if(signal.aborted)throw new DOMException("Cancelado","AbortError");
    return {isbn:isbnFromText(data.text),text:data.text};
  }finally{
    signal.removeEventListener("abort",abort);await worker.terminate().catch(()=>undefined);
  }
}
