import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { tasksForDate, validDate } from "@/lib/personal-plan";

export const dynamic = "force-dynamic";
const KEY = "personal-plan-2027-v1";
const title = z.string().trim().min(1).max(180);
const amount = z.number().finite().min(-1e12).max(1e12);
const date = z.string().refine(validDate);
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const planSchema = z.object({
  version: z.literal(1),
  year: z.number().int().min(2000).max(2100),
  target: amount.nonnegative(),
  months: z.array(z.object({ title: z.string().max(180), steps: z.array(title).max(6), target: amount.nonnegative() })).length(12),
  routines: z.array(z.object({ id, title, days: z.array(z.number().int().min(0).max(6)).max(7), startsOn: date.optional(), endsOn: date.optional() })).max(200),
  profit: z.record(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), amount),
  checks: z.record(z.string().max(120), z.string().max(45)),
  overrides: z.record(z.string().max(120), z.object({ title: title.optional(), hidden: z.boolean().optional() })),
  extras: z.array(z.object({ id, date, title })).max(2000),
});
const reply = (body: unknown, status = 200) => NextResponse.json(body, {
  status, headers: { "Cache-Control": "private, no-store" },
});

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return reply({ error: "Entre na sua conta." }, 401);
  const { data, error } = await supabase.from("user_data").select("value,updated_at")
    .eq("user_id", user.id).eq("key", KEY).maybeSingle();
  if (error) return reply({ error: "Não foi possível abrir o plano." }, 503);
  const parsed = planSchema.safeParse(data?.value);
  if (data && !parsed.success) return reply({ error: "O plano salvo precisa de revisão." }, 500);
  const requested = req.nextUrl.searchParams.get("date");
  return reply({
    plan: parsed.success ? parsed.data : null,
    revision: data?.updated_at ?? null,
    ...(requested && parsed.success ? { tasks: tasksForDate(parsed.data, requested) } : {}),
  });
}

export async function PUT(req: NextRequest) {
  const origin = req.headers.get("origin");
  let allowed = false;
  try {
    const u = new URL(origin ?? "");
    allowed = (u.origin === req.nextUrl.origin || u.host === req.headers.get("host")) &&
      (u.protocol === "https:" || u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname)) &&
      (!req.headers.get("sec-fetch-site") || req.headers.get("sec-fetch-site") === "same-origin");
  } catch { /* invalid origin */ }
  if (!allowed) return reply({ error: "Origem inválida." }, 403);
  if (!req.headers.get("content-type")?.startsWith("application/json")) return reply({ error: "Formato inválido." }, 415);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return reply({ error: "Entre na sua conta." }, 401);
  let body: unknown;
  try {
    if (Number(req.headers.get("content-length")) > 1_000_000) return reply({ error: "Plano muito grande." }, 413);
    const raw = await req.text();
    if (Buffer.byteLength(raw, "utf8") > 1_000_000) return reply({ error: "Plano muito grande." }, 413);
    body = JSON.parse(raw);
  } catch { return reply({ error: "Formato inválido." }, 400); }
  const parsed = z.object({ plan: planSchema, revision: z.string().max(45).nullable() }).safeParse(body);
  if (!parsed.success) return reply({ error: "Plano inválido." }, 400);
  const { plan, revision } = parsed.data;
  const updated_at = new Date().toISOString();
  if (revision === null) {
    const { data, error } = await supabase.from("user_data").insert({ user_id: user.id, key: KEY, value: plan, updated_at })
      .select("updated_at").single();
    if (error?.code === "23505") return reply({ error: "O plano mudou em outro dispositivo." }, 409);
    if (error || !data) return reply({ error: "Não foi possível salvar." }, 503);
    return reply({ revision: data.updated_at });
  }
  const { data, error } = await supabase.from("user_data").update({ value: plan, updated_at })
    .eq("user_id", user.id).eq("key", KEY).eq("updated_at", revision).select("updated_at").maybeSingle();
  if (error) return reply({ error: "Não foi possível salvar." }, 503);
  if (!data) return reply({ error: "O plano mudou em outro dispositivo." }, 409);
  return reply({ revision: data.updated_at });
}
