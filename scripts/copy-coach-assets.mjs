import { mkdir, copyFile, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";
const dest = join(process.cwd(), "public/pose-coach");
const source = join(process.cwd(), "node_modules/@mediapipe/tasks-vision/wasm");
const modelHash = "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a";
const modelURL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const hash = data => createHash("sha256").update(data).digest("hex");
await mkdir(join(dest, "wasm"), { recursive: true });
for (const file of ["vision_wasm_internal.js","vision_wasm_internal.wasm","vision_wasm_nosimd_internal.js","vision_wasm_nosimd_internal.wasm"]) {
 await copyFile(join(source,file),join(dest,"wasm",file));
}
const model = join(dest,"pose_landmarker_lite.task");
try {
 const cached = await readFile(model).catch(()=>null);
 if (!cached || hash(cached) !== modelHash) {
  const response = await fetch(modelURL,{signal:AbortSignal.timeout(20000),redirect:"error"});
  if(!response.ok) throw new Error("Modelo indisponível");
  const data=Buffer.from(await response.arrayBuffer());
  if(hash(data)!==modelHash) throw new Error("Integridade do modelo inválida");
  await writeFile(model,data);
 }
 console.log("Pose coach assets verified.");
} catch {
 console.warn("Pose coach: model unavailable during build. Coach will fetch and verify the fixed official model on demand; other sections remain available.");
}
