"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Pencil, Plus, Target } from "lucide-react";
import { activeHabit, addDays, emptyPlan, monthBounds, monthWeeks, reviseHabits, tasksForMonth, todayKey, validDate, type PersonalPlan, type PlanTask } from "@/lib/personal-plan";
import "./planner.css";

type View = "Ano" | "Mês" | "Semana" | "Dia";
type Edit = { kind: "month"; index: number } | { kind: "task"; task: PlanTask } | { kind: "extra" } | { kind: "routines" } | { kind: "target" };
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 });
const number = (n: number) => Number.isFinite(n) ? n : 0;
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "UTC" }).format(new Date(date + "T12:00:00Z"));
const monthKey = (year: number, index: number) => monthBounds(year, index)[0].slice(0, 7);
const uid = () => crypto.randomUUID();
const clamp = (date: string, year: number) => date < year + "-01-01" ? year + "-01-01" : date > year + "-12-31" ? year + "-12-31" : date;
const monday = (date: string) => addDays(date, -((new Date(date + "T12:00:00Z").getUTCDay() + 6) % 7));

async function fetchPlan(signal?: AbortSignal): Promise<{ plan: PersonalPlan | null; revision: string | null }> {
  const response = await fetch("/api/personal-plan", { cache: "no-store", signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Não foi possível abrir o plano.");
  return data;
}

export function PersonalPlanner() {
  const [plan, setPlan] = useState<PersonalPlan | null>(null);
  const [revision, setRevision] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("2027-01-01");
  const [view, setView] = useState<View>("Dia");
  const [edit, setEdit] = useState<Edit | null>(null);
  const [draft, setDraft] = useState<PersonalPlan | null>(null);

  async function reload() {
    try {
      const data = await fetchPlan();
      setPlan(data.plan); setRevision(data.revision); setError("");
      const requested = new URLSearchParams(window.location.search).get("date");
      const year = data.plan?.year ?? 2027;
      setSelected(clamp(requested && validDate(requested) ? requested : todayKey(), year));
    } catch (e) { setError(e instanceof Error ? e.message : "Sem conexão."); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    const controller = new AbortController();
    fetchPlan(controller.signal).then(data => {
      setPlan(data.plan); setRevision(data.revision); setError("");
      const requested = new URLSearchParams(window.location.search).get("date");
      const year = data.plan?.year ?? 2027;
      setSelected(clamp(requested && validDate(requested) ? requested : todayKey(), year));
    }).catch(e => {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Sem conexão.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function save(next: PersonalPlan) {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/personal-plan", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: next, revision }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(response.status === 409
        ? "O plano mudou em outro dispositivo. Recarregue antes de editar novamente."
        : data.error || "Não foi possível salvar.");
      setPlan(next); setRevision(data.revision); setEdit(null); setDraft(null);
      return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Sem conexão."); return false; }
    finally { setBusy(false); }
  }
  const all = useMemo(() => plan ? Array.from({ length: 12 }, (_, i) => tasksForMonth(plan, i)).flat() : [], [plan]);
  const year = plan?.year ?? 2027;
  const month = Number(selected.slice(5, 7)) - 1;
  const start = monday(selected);
  const end = addDays(start, 6);
  const monthPrefix = selected.slice(0, 7);
  const visible = all.filter(t => view === "Dia" ? t.date === selected :
    view === "Semana" ? t.date >= start && t.date <= end : t.date.startsWith(monthPrefix));
  const done = visible.filter(t => t.done).length;
  const totalProfit = plan ? Object.values(plan.profit).reduce((a, b) => a + b, 0) : 0;
  const percent = plan && plan.target > 0 ? totalProfit / plan.target * 100 : 0;
  function move(direction: number) {
    if (view === "Dia" || view === "Semana") setSelected(clamp(addDays(selected, direction * (view === "Dia" ? 1 : 7)), year));
    else if (view === "Mês") {
      const d = new Date(Date.UTC(year, month + direction, 1, 12)).toISOString().slice(0, 10);
      setSelected(clamp(d, year));
    }
  }
  function openEdit(next: Edit) {
    if (!plan) return;
    const copy = structuredClone(plan);
    if (next.kind === "routines") copy.routines = copy.routines.filter(h => activeHabit(h, clamp(todayKey(), year)));
    setDraft(copy); setEdit(next); setError("");
  }
  function toggle(task: PlanTask) {
    if (!plan || busy) return;
    const next = structuredClone(plan);
    if (task.done) delete next.checks[task.id];
    else next.checks[task.id] = new Date().toISOString();
    void save(next);
  }
  function taskRow(task: PlanTask) {
    return <div className="pp-task" key={task.id}>
      <button type="button" className={"pp-check " + (task.done ? "checked" : "")} disabled={busy}
        aria-label={(task.done ? "Reabrir " : "Concluir ") + task.title} aria-pressed={task.done} onClick={() => toggle(task)}>
        {task.done && <Check size={16} />}
      </button>
      <div className={task.done ? "pp-done" : ""}><strong>{task.title}</strong>
        <small>{task.kind === "routine" ? "Hábito" : task.kind === "week" ? "Foco semanal" : "Ação pessoal"}</small>
      </div>
      <button type="button" className="pp-icon" aria-label={"Editar " + task.title}
        onClick={() => openEdit({ kind: "task", task })}><Pencil size={15} /></button>
    </div>;
  }
  function chooseDate(date: string) { setSelected(date); setView("Dia"); }
  return <section className="pp-root" aria-label="Planejamento pessoal">
    <header className="pp-header"><div><span className="pp-kicker"><Target size={16} /> PLANEJAMENTO PESSOAL</span>
      <h2>Meu ano em ação</h2><p>Da visão anual às pequenas ações de cada dia.</p></div>
      <Link className="pp-link" href="/rotina"><CalendarDays size={16} /> Abrir rotina</Link>
    </header>
    {error && <div className="pp-error" role="alert">{error} <button type="button" onClick={() => void reload()}>Recarregar</button></div>}
    {loading ? <p>Carregando plano…</p> : !plan ? <div className="pp-card">
      <p>Seu plano pessoal ainda não foi criado.</p>
      <button className="pp-link" disabled={busy} onClick={() => void save(emptyPlan(2027))}>Criar plano de 2027</button>
    </div> : <>
      <div className="pp-summary pp-card">
        <div><small>Meta financeira anual</small><strong>{money.format(plan.target)}</strong></div>
        <div><small>Lucro acumulado informado</small><strong>{money.format(totalProfit)}</strong></div>
        <button type="button" className="pp-icon" aria-label="Editar meta e lucros" onClick={() => openEdit({ kind: "target" })}><Pencil size={16} /></button>
        <div className="pp-track" role="progressbar" aria-label="Progresso financeiro" aria-valuenow={Math.max(0, Math.min(100, percent))} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: Math.max(0, Math.min(100, percent)) + "%" }} /></div>
        <small>{percent.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% da meta anual</small>
      </div>
      <div className="pp-tabs" role="tablist" aria-label="Período">
        {(["Ano", "Mês", "Semana", "Dia"] as View[]).map(v => <button type="button" role="tab" aria-selected={v === view}
          className={v === view ? "active" : ""} key={v} onClick={() => setView(v)}>{v}</button>)}
      </div>
      {view !== "Ano" && <div className="pp-nav">
        <button type="button" className="pp-icon" aria-label="Período anterior" onClick={() => move(-1)}><ChevronLeft size={19} /></button>
        <strong>{view === "Dia" ? format(selected, { dateStyle: "full" }) : view === "Mês"
          ? format(selected, { month: "long", year: "numeric" })
          : format(start, { day: "numeric", month: "short" }) + " – " + format(end, { day: "numeric", month: "short" })}</strong>
        <button type="button" className="pp-icon" aria-label="Próximo período" onClick={() => move(1)}><ChevronRight size={19} /></button>
        <input aria-label="Escolher data" type="date" min={year + "-01-01"} max={year + "-12-31"} value={selected}
          onChange={e => { if (validDate(e.target.value)) setSelected(clamp(e.target.value, year)); }} />
        <button type="button" className="pp-link" onClick={() => { setSelected(clamp(todayKey(), year)); setView("Dia"); }}>Hoje</button>
      </div>}
      {view === "Ano" && <div className="pp-months">
        {plan.months.map((m, i) => {
          const tasks = all.filter(t => t.date.startsWith(monthKey(year, i)));
          return <article className="pp-card" key={i}>
            <button type="button" className="pp-month-name" onClick={() => { setSelected(monthBounds(year, i)[0]); setView("Mês"); }}>
              {format(monthBounds(year, i)[0], { month: "long" })} <ChevronRight size={16} /></button>
            <strong>{m.title || "Sem foco definido"}</strong>
            <small>{tasks.filter(t => t.done).length} de {tasks.length} ações concluídas</small>
            <small>Lucro informado · {money.format(plan.profit[monthKey(year, i)] ?? 0)}</small>
          </article>;
        })}
      </div>}
      {view !== "Ano" && <div className="pp-card">
        <div className="pp-row"><div><small>Foco do mês</small><h3>{plan.months[month].title || "Defina o foco do mês"}</h3></div>
          <button type="button" className="pp-icon" aria-label="Editar mês" onClick={() => openEdit({ kind: "month", index: month })}><Pencil size={16} /></button></div>
        <div className="pp-row"><small>{done} de {visible.length} ações concluídas neste período</small></div>
        <small>Meta financeira do mês · {money.format(plan.months[month].target)}</small>
        {view !== "Mês" && <small>Foco da semana · {all.find(t => t.kind === "week" && t.date === monthWeeks(year, month).find(w => selected >= w.start && selected <= w.end)?.start)?.title || "Sem foco definido"}</small>}
        <div className="pp-track"><span style={{ width: (visible.length ? done / visible.length * 100 : 0) + "%" }} /></div>
        {view === "Dia" ? <div className="pp-list">{visible.length ? visible.map(taskRow) : <p>Nenhuma ação prevista para este dia.</p>}</div>
          : view === "Semana" ? Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter(d => d.startsWith(String(year))).map(d =>
            <div className="pp-day-group" key={d}><button type="button" className="pp-month-name" onClick={() => chooseDate(d)}>
              {format(d, { weekday: "long", day: "numeric", month: "short" })} <ChevronRight size={15} /></button>
              {visible.filter(t => t.date === d).map(taskRow)}</div>)
          : <div className="pp-list">{plan.months[month].steps.map((s, i) => <p key={i}>• {s}</p>)}
              {visible.filter(t => t.kind === "week" || t.kind === "extra").map(t =>
                <div key={t.id}><button type="button" className="pp-month-name" onClick={() => chooseDate(t.date)}>
                  {format(t.date, { day: "numeric", month: "short" })} <ChevronRight size={15} /></button>{taskRow(t)}</div>)}</div>}
        <div className="pp-actions">
          <button type="button" className="pp-link" onClick={() => openEdit({ kind: "extra" })}><Plus size={16} /> Nova ação</button>
          <button type="button" className="pp-link" onClick={() => openEdit({ kind: "routines" })}><Pencil size={15} /> Hábitos</button>
        </div>
      </div>}
    </>}
    {edit && draft && <div className="pp-overlay" role="presentation">
      <form className="pp-dialog" role="dialog" aria-modal="true" aria-label="Editar planejamento" onSubmit={e => {
        e.preventDefault();
        if (edit.kind === "routines" && plan) {
          void save(reviseHabits(plan, draft.routines, clamp(todayKey(), year), uid));
        } else if (edit.kind === "extra") {
          void save({ ...draft, extras: draft.extras.map(x => x.id === "draft" ? { ...x, id: uid() } : x) });
        } else {
          void save({ ...draft, months: draft.months.map(m => ({ ...m, steps: m.steps.map(s => s.trim()).filter(Boolean) })) });
        }
      }}>
        <h3>{edit.kind === "month" ? "Editar mês" : edit.kind === "task" ? "Editar ação" :
          edit.kind === "extra" ? "Nova ação" : edit.kind === "routines" ? "Hábitos recorrentes" : "Meta e resultados"}</h3>
        {edit.kind === "month" && <>
          <label>Foco do mês<input required maxLength={180} value={draft.months[edit.index].title}
            onChange={e => { const d = structuredClone(draft); d.months[edit.index].title = e.target.value; setDraft(d); }} /></label>
          <label>Focos semanais, um por linha (até 6)<textarea value={draft.months[edit.index].steps.join("\n")}
            onChange={e => { const d = structuredClone(draft); d.months[edit.index].steps = e.target.value.split("\n"); setDraft(d); }} /></label>
          <label>Meta financeira do mês<input type="number" min="0" value={draft.months[edit.index].target}
            onChange={e => { const d = structuredClone(draft); d.months[edit.index].target = number(+e.target.value); setDraft(d); }} /></label>
        </>}
        {edit.kind === "task" && <>
          <label>Ação<input required maxLength={180} value={draft.overrides[edit.task.id]?.title ?? edit.task.title}
            onChange={e => setDraft({ ...draft, overrides: { ...draft.overrides, [edit.task.id]: { title: e.target.value } } })} /></label>
          <button type="button" className="pp-link" onClick={() => setDraft({ ...draft, overrides: { ...draft.overrides, [edit.task.id]: { hidden: true } } })}>Ocultar esta ação</button>
        </>}
        {edit.kind === "extra" && <>
          <label>Data<input type="date" required min={year + "-01-01"} max={year + "-12-31"} value={draft.extras.at(-1)?.id === "draft" ? draft.extras.at(-1)!.date : selected}
            onChange={e => setDraft({ ...draft, extras: [...draft.extras.filter(x => x.id !== "draft"), { id: "draft", date: e.target.value, title: draft.extras.find(x => x.id === "draft")?.title || "" }] })} /></label>
          <label>Ação<input required maxLength={180} value={draft.extras.find(x => x.id === "draft")?.title ?? ""}
            onChange={e => setDraft({ ...draft, extras: [...draft.extras.filter(x => x.id !== "draft"), { id: "draft", date: draft.extras.find(x => x.id === "draft")?.date || selected, title: e.target.value }] })} /></label>
        </>}
        {edit.kind === "target" && <>
          <label>Meta anual (R$)<input type="number" required min="0" value={draft.target} onChange={e => setDraft({ ...draft, target: number(+e.target.value) })} /></label>
          {draft.months.map((_, i) => <label key={i}>{format(monthBounds(year, i)[0], { month: "long" })} · lucro realizado
            <input type="number" step="0.01" placeholder="Não informado" value={draft.profit[monthKey(year, i)] ?? ""}
              onChange={e => { const p = { ...draft.profit }; const key = monthKey(year, i);
                if (e.target.value === "") delete p[key]; else p[key] = number(+e.target.value); setDraft({ ...draft, profit: p }); }} /></label>)}
        </>}
        {edit.kind === "routines" && <>
          <small>Alterações passam a valer a partir de hoje. O histórico anterior é preservado.</small>
          {draft.routines.map((r, i) => <div className="pp-habit" key={r.id}>
            <label>Hábito<input required maxLength={180} value={r.title} onChange={e => {
              const d = structuredClone(draft); d.routines[i].title = e.target.value; setDraft(d);
            }} /></label>
            <div className="pp-days">{["D", "S", "T", "Q", "Q", "S", "S"].map((label, day) => <button type="button" key={day}
              aria-label={["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"][day]}
              aria-pressed={r.days.includes(day)} className={r.days.includes(day) ? "active" : ""}
              onClick={() => { const d = structuredClone(draft); const days = d.routines[i].days;
                d.routines[i].days = days.includes(day) ? days.filter(x => x !== day) : [...days, day]; setDraft(d); }}>{label}</button>)}</div>
            <button type="button" onClick={() => setDraft({ ...draft, routines: draft.routines.filter(x => x.id !== r.id) })}>Remover hábito</button>
          </div>)}
          <button type="button" onClick={() => setDraft({ ...draft, routines: [...draft.routines, { id: uid(), title: "", days: [1, 2, 3, 4, 5] }] })}>Adicionar hábito</button>
        </>}
        {error && <p role="alert">{error}</p>}
        <div className="pp-actions">
          <button type="button" onClick={() => { setEdit(null); setDraft(null); }}>Cancelar</button>
          <button className="pp-link" disabled={busy} type="submit">Salvar</button>
        </div>
      </form>
    </div>}
  </section>;
}
