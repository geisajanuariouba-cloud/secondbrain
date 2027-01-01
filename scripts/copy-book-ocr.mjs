// Self-host the pinned OCR engine and Portuguese/English models. No photo is sent
// to an OCR provider; builds copy only installed, lockfile-resolved assets.
import { mkdir, copyFile, readdir } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
const out = resolve('public/book-ocr');
await mkdir(out,{recursive:true});
await copyFile('node_modules/tesseract.js/dist/worker.min.js',resolve(out,'worker.min.js'));
const core = 'node_modules/tesseract.js-core';
for (const name of await readdir(core)) {
  if (/^tesseract-core-(?:simd-)?lstm\.wasm(?:\.js)?$/.test(name)) await copyFile(resolve(core,name),resolve(out,name));
}
for (const lang of ['por','eng']) {
  const file=resolve('node_modules','@tesseract.js-data',lang,'4.0.0_best_int',lang+'.traineddata.gz');
  await copyFile(file,resolve(out,basename(file)));
}
await copyFile('node_modules/tesseract.js/LICENSE.md',resolve(out,'LICENSE-tesseract.js.txt')).catch(async()=>copyFile('node_modules/tesseract.js/LICENSE',resolve(out,'LICENSE-tesseract.js.txt')));
await copyFile(resolve(core,'LICENSE'),resolve(out,'LICENSE-tesseract-core.txt'));
console.log('OCR local: worker, LSTM (SIMD e fallback) e modelos por/eng preparados.');
