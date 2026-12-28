import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { wakeTemplateFor } from "@/lib/wake-routine-template";

export const dynamic = "force-dynamic";
const KEY = "rotina-pessoal-plano-v1";
const maxBody = 384_000;
const reply = (body: unknown, status=200) => NextResponse.json(body, {status,headers:{"Cache-Control":"private, no-store"}});
const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const dateKey = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
function validInboxItem(x: unknown) {
  if (!record(x) || typeof x.id !== "string" || typeof x.title !== "string" || x.title.length > 180 ||
    typeof x.area !== "string" || x.start !== null || x.fixed !== false || x.done !== false ||
    !Number.isInteger(x.duration) || Number(x.duration) < 1 || Number(x.duration) > 900 || !record(x.intent)) return false;
  const a = x.intent;
  return dateKey(a.date) && (a.start === null || Number.isInteger(a.start) && Number(a.start) >= 0 && Number(a.start) < 1440) &&
    typeof a.fixed === "boolean" && typeof a.ambiguous === "boolean";
}
function validWakeRoutine(v: unknown) {
  if (v === undefined) return true;
  if (!record(v) || v.version !== 1 || typeof v.appliedAt !== "string" ||
    v.appliedAt.length > 35 || !Number.isFinite(Date.parse(v.appliedAt))) return false;
  const counts = [v.createdCount,v.scheduledCount,v.unscheduledCount,v.existingCount];
  return counts.every(n=>Number.isInteger(n)&&Number(n)>=0&&Number(n)<=10) &&
    Number(v.scheduledCount)+Number(v.unscheduledCount)===Number(v.createdCount) &&
    Number(v.createdCount)+Number(v.existingCount)===10;
}
function validState(s: unknown) {
  if (!record(s) || !Number.isInteger(s.end) || Number(s.end)<540 || Number(s.end)>1439 ||
    !Number.isInteger(s.dur) || Number(s.dur)<5 || Number(s.dur)>180 || !record(s.days)) return false;
  if (s.inbox !== undefined && (!Array.isArray(s.inbox) || s.inbox.length > 200 || !s.inbox.every(validInboxItem))) return false;
  if (s.sound !== undefined && typeof s.sound !== "boolean") return false;
  return Object.entries(s.days).every(([key,value]) => /^\d{4}-\d{2}-\d{2}$/.test(key) &&
    record(value) && Array.isArray(value.items) && Array.isArray(value.questions) && validWakeRoutine(value.wakeRoutine) &&
    value.items.every(x=>record(x) && typeof x.id==="string" && typeof x.title==="string" &&
      typeof x.area==="string" && Number.isInteger(x.duration) && Number(x.duration)>0 &&
      (x.start===null || Number.isInteger(x.start) && Number(x.start)>=0 && Number(x.start)+Number(x.duration)<=1440)) &&
    value.questions.every(x=>record(x)&&typeof x.id==="string"&&typeof x.raw==="string"&&typeof x.prompt==="string"&&record(x.x)));
}

export async function GET() {
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) return reply({error:"Sessão necessária"},401);
  const {data,error}=await supabase.from("user_data").select("value,updated_at").eq("user_id",user.id).eq("key",KEY).maybeSingle();
  if(error) return reply({error:"Não consegui abrir o plano"},503);
  return reply({state:data?.value??null,revision:data?.updated_at??null,wakeRoutineTemplate:wakeTemplateFor(user.id,process.env.SECOND_BRAIN_WAKE_ROUTINE)});
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const site = req.headers.get("sec-fetch-site");
  let sameOrigin = false;
  try {
    const parsed = new URL(origin ?? "");
    sameOrigin = (parsed.origin === req.nextUrl.origin || parsed.host === req.headers.get("host")) &&
      (parsed.protocol === "https:" || parsed.protocol === "http:" && ["127.0.0.1", "localhost"].includes(parsed.hostname)) &&
      (!site || site === "same-origin");
  } catch { /* invalid Origin */ }
  if(!sameOrigin) return reply({error:"Origem inválida"},403);
  if(!req.headers.get("content-type")?.startsWith("application/json")) return reply({error:"Formato inválido"},415);
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) return reply({error:"Sessão necessária"},401);
  let payload: unknown;
  try{
    if(Number(req.headers.get("content-length"))>maxBody) return reply({error:"Plano muito grande"},413);
    const raw=await req.text();
    if(Buffer.byteLength(raw,"utf8")>maxBody) return reply({error:"Plano muito grande"},413);
    payload=JSON.parse(raw);
  }catch{return reply({error:"Formato inválido"},400)}
  if(!record(payload)||!validState(payload.state)||!(payload.revision===null||typeof payload.revision==="string"&&
    payload.revision.length<45&&Number.isFinite(Date.parse(payload.revision)))) return reply({error:"Plano inválido"},400);
  const value=payload.state;
  const updated_at=new Date().toISOString();
  if(payload.revision===null){
    const {data,error}=await supabase.from("user_data").insert({user_id:user.id,key:KEY,value,updated_at}).select("updated_at").single();
    if(error?.code==="23505") return reply({error:"A rotina mudou em outro dispositivo"},409);
    if(error||!data) return reply({error:"Não consegui salvar o plano"},503);
    return reply({revision:data.updated_at});
  }
  const {data,error}=await supabase.from("user_data").update({value,updated_at}).eq("user_id",user.id).eq("key",KEY)
    .eq("updated_at",payload.revision as string).select("updated_at").maybeSingle();
  if(error) return reply({error:"Não consegui salvar o plano"},503);
  if(!data) return reply({error:"A rotina mudou em outro dispositivo"},409);
  return reply({revision:data.updated_at});
}
