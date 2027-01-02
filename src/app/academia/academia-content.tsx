"use client";
import {useHealthData} from "@/lib/health-example";

import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Dumbbell, Plus, Flame, X, Check, CheckCircle2, Camera } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Card, SectionTitle, Badge } from "@/components/ui/card";
import { EXERCISES } from "@/lib/data";
import { todayLocalISO } from "@/lib/date-utils";
import { PoseCoach } from "./pose-coach";
import { TrainingStudio } from "./training-studio";
import { COACH_PROFILES, upsertSession, type CoachSession } from "./pose-coach-model";

const CATEGORY_NAMES: Record<string, string> = {
  A: "Inferiores", B: "Costas & Bíceps", C: "Ombros & Tríceps", D: "Core", E: "Cardio",
};
const CATEGORY_COLORS: Record<string, string> = {
  A: "var(--c-rose)", B: "var(--secondary)", C: "var(--primary)", D: "var(--accent)", E: "var(--success)",
};

const TREINO_OPTIONS = ["A", "B", "C", "D", "E", "Livre"];

type WorkoutLog = {
  id: string;
  date: string;
  treino: string;
  notes: string;
};

function todayISO() {
  return todayLocalISO();
}

type CoachEntryOptions={exercise?:string;targets?:{sets:number;reps:number;rest:number};plan?:Array<{name:string;sets:number;reps:number;rest:number}>;category?:string};

export default function AcademiaPage() {
 const {storage:localStorage,example}=useHealthData();
  const categories = Array.from(new Set(EXERCISES.map((e) => e.category)));
  const [showForm, setShowForm] = useState(false);
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [form, setForm] = useState({ treino: "A", notes: "" });
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [coachOpen, setCoachOpen] = useState(false);
  const [coachEntry,setCoachEntry]=useState<CoachEntryOptions>({});
  const [manualSelection,setManualSelection]=useState<{name:string;category?:string;nonce:number}|null>(null);
  const [coachSessions, setCoachSessions] = useState<CoachSession[]>([]);

  function refreshHistory() {
    const saved = localStorage.getItem("academia-logs");
    if (saved) setLogs(JSON.parse(saved));
    const savedChecked = localStorage.getItem(`academia-checked-${todayISO()}`);
    if (savedChecked) setChecked(JSON.parse(savedChecked));
    try { const stored = JSON.parse(localStorage.getItem("academia-coach-sessions-v1") ?? "[]"); if (Array.isArray(stored)) setCoachSessions(stored); } catch { /* Keep legacy data intact. */ }
  }
  useEffect(() => { refreshHistory(); }, []);

  const handleRegister = () => {
    const log: WorkoutLog = {
      id: `wl-${Date.now()}`,
      date: todayISO(),
      treino: form.treino,
      notes: form.notes.trim(),
    };
    const updated = [log, ...logs];
    setLogs(updated);
    localStorage.setItem("academia-logs", JSON.stringify(updated));
    if(!example)window.dispatchEvent(new CustomEvent("health-data-update"));
    setForm({ treino: "A", notes: "" });
    setShowForm(false);
  };

  const toggleExercise = (name: string) => {
    const next = { ...checked, [name]: !checked[name] };
    setChecked(next);
    localStorage.setItem(`academia-checked-${todayISO()}`, JSON.stringify(next));
  };

  function openCoach(exercise?: string,options?:Omit<CoachEntryOptions,"exercise">) {
    setCoachEntry({exercise,...options});
    setCoachOpen(true);
    setShowForm(false);
  }

  function saveCoach(session: CoachSession) {
    if (!session.sets.length) return true;
    try {
      const existing: CoachSession[] = JSON.parse(localStorage.getItem("academia-coach-sessions-v1") ?? "[]");
      if (!Array.isArray(existing)) return false;
      const updatedSessions = upsertSession(existing, session);
      localStorage.setItem("academia-coach-sessions-v1", JSON.stringify(updatedSessions));
      setCoachSessions(updatedSessions);
      // Preserve existing history; count one coached workout per category/day, not one per set.
      const currentLogs: WorkoutLog[] = JSON.parse(localStorage.getItem("academia-logs") ?? "[]");
      if (!Array.isArray(currentLogs)) return false;
      const group = updatedSessions.filter(x => x.date === session.date && x.category === session.category);
      const allSets = group.flatMap(x => x.sets);
      const automatic: WorkoutLog = {
        id: `coach-${session.date}-${session.category}`,
        date: session.date, treino: session.category,
        notes: `Personal IA • ${allSets.filter(x => x.completed).length} séries concluídas • ${allSets.reduce((n,x) => n+x.reps,0)} repetições`,
      };
      const updatedLogs = [automatic, ...currentLogs.filter(x => x.id !== automatic.id)];
      localStorage.setItem("academia-logs", JSON.stringify(updatedLogs)); setLogs(updatedLogs);
      if (session.sets.filter(x => x.completed).length >= session.targets.sets && session.finished) {
        const key = `academia-checked-${session.date}`;
        const previous = JSON.parse(localStorage.getItem(key) ?? "{}");
        const next = { ...previous, [session.exercise]: true };
        localStorage.setItem(key, JSON.stringify(next));
        if (session.date === todayISO()) setChecked(next);
      }
      if(!example)window.dispatchEvent(new CustomEvent("health-data-update"));
      return true;
    } catch { return false; }
  }

  const thisMonthLogs = logs.filter((l) => l.date.startsWith(todayISO().slice(0, 7)));
  const streak = (() => {
    const dates = new Set(logs.map((l) => l.date));
    let count = 0;
    const d = new Date();
    while (dates.has(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)) {
      count++;
      d.setDate(d.getDate() - 1);
    }
    return count;
  })();

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      {coachOpen && <PoseCoach key={coachEntry.exercise ?? "free"} initialExercise={coachEntry.exercise} initialTargets={coachEntry.targets} initialPlan={coachEntry.plan} initialCategory={coachEntry.category} onSave={saveCoach} onClose={() => setCoachOpen(false)} onManualExercise={(name)=>{setCoachOpen(false);setManualSelection({name,category:coachEntry.category,nonce:Date.now()});}}/>}

      {/* Modal de registro */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <SectionTitle>Registrar treino de hoje</SectionTitle>
                <button onClick={() => setShowForm(false)} className="text-text-muted hover:text-text transition-colors">
                  <X size={18} />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-text-muted">Treino</label>
                  <div className="flex flex-wrap gap-2">
                    {TREINO_OPTIONS.map((t) => (
                      <button
                        key={t}
                        onClick={() => setForm((f) => ({ ...f, treino: t }))}
                        className="rounded-xl border px-4 py-2 text-sm font-bold transition-all"
                        style={{
                          borderColor: form.treino === t ? "var(--c-rose)" : "var(--border)",
                          background: form.treino === t ? "color-mix(in srgb, var(--c-rose) 15%, transparent)" : "transparent",
                          color: form.treino === t ? "var(--c-rose)" : "var(--text-secondary)",
                        }}
                      >
                        {t === "Livre" ? "Livre" : `Treino ${t} — ${CATEGORY_NAMES[t] ?? ""}`}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-text-muted">Observações (opcional)</label>
                  <textarea
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="Ex: PR no supino, cardio 20min..."
                    rows={2}
                    className="w-full resize-none rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-c-rose/60 focus:ring-1 focus:ring-c-rose/20"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setShowForm(false)} className="rounded-xl border border-border px-4 py-2 text-sm text-text-muted hover:text-text transition-colors">
                    Cancelar
                  </button>
                  <button
                    onClick={handleRegister}
                    className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white transition-transform hover:scale-[1.02]"
                    style={{ background: "var(--c-rose)" }}
                  >
                    <Check size={15} /> Salvar treino
                  </button>
                </div>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <TrainingStudio onCoach={openCoach} onHistoryChange={refreshHistory} coachNames={COACH_PROFILES.map(p=>p.name)} onQuickLog={()=>setShowForm(v=>!v)} manualSelection={manualSelection} />

      <details className="group"><summary className="mb-3 cursor-pointer text-sm font-semibold text-text-secondary">Indicadores das fichas anteriores</summary><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard index={0} label="Treinos no mês" value={thisMonthLogs.length} icon={<Dumbbell size={18} />} accent="var(--c-rose)" />
        <StatCard index={1} label="Sequência" value={`${streak} dia${streak !== 1 ? "s" : ""}`} icon={<Flame size={18} />} accent="var(--warning)" />
        <StatCard index={2} label="Fichas ativas" value={categories.length} icon={<Dumbbell size={18} />} accent="var(--secondary)" />
        <StatCard index={3} label="Exercícios" value={EXERCISES.length} icon={<Dumbbell size={18} />} accent="var(--primary)" />
      </div></details>

      {coachSessions.length > 0 && <Card>
        <SectionTitle>Histórico do personal IA</SectionTitle>
        <div className="mt-3 space-y-2">
          {coachSessions.slice(0,8).map(s => <div key={s.id} className="rounded-xl border border-border bg-surface-2/40 px-3 py-3">
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-sm font-semibold">{s.exercise}</span>
              <span className="text-xs text-text-muted">{new Date(s.date+"T12:00:00").toLocaleDateString("pt-BR")} · {s.finished?"Encerrado":"Em andamento"}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">{s.sets.map(set => <span key={set.number} className="rounded-lg bg-surface-2 px-2 py-1 text-xs"><span className="font-bold">S{set.number}</span> · {set.reps} reps {set.completed?"✓":"• parcial"}</span>)}</div>
          </div>)}
        </div>
      </Card>}

      {/* Histórico recente */}
      {logs.length > 0 && (
        <Card>
          <SectionTitle>Histórico recente</SectionTitle>
          <div className="mt-3 space-y-2">
            {logs.slice(0, 5).map((l) => (
              <div key={l.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface-2/40 px-3 py-2.5">
                <CheckCircle2 size={16} style={{ color: "var(--c-rose)" }} />
                <span className="text-sm font-semibold">Treino {l.treino}</span>
                {l.notes && <span className="flex-1 truncate text-xs text-text-muted">{l.notes}</span>}
                <span className="shrink-0 text-xs text-text-muted">{new Date(l.date + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <details className="group"><summary className="mb-3 cursor-pointer rounded-xl bg-surface-2 p-3 text-sm font-semibold text-text-secondary">Checklist das fichas originais</summary><div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {categories.map((cat) => {
          const exercises = EXERCISES.filter((e) => e.category === cat);
          const color = CATEGORY_COLORS[cat];
          const doneCat = exercises.filter((e) => checked[e.name]).length;
          return (
            <Card key={cat}>
              <SectionTitle
                action={
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-text-muted">{doneCat}/{exercises.length}</span>
                    <Badge color={color} soft={false}>Treino {cat}</Badge>
                  </div>
                }
              >
                {CATEGORY_NAMES[cat]}
              </SectionTitle>
              <div className="space-y-2">
                {exercises.map((e) => (
                  <div key={e.name} className="flex items-stretch gap-2">
                  <button
                    onClick={() => toggleExercise(e.name)}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                      checked[e.name] ? "border-c-rose/30 bg-surface-2/20 opacity-60" : "border-border bg-surface-2/40 hover:border-c-rose/30"
                    }`}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}>
                      {checked[e.name] ? <CheckCircle2 size={15} /> : <Dumbbell size={15} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-semibold ${checked[e.name] ? "line-through text-text-muted" : ""}`}>{e.name}</p>
                      <p className="truncate text-[11px] text-text-muted">{e.muscle.join(", ")}</p>
                    </div>
                    <span className="rounded-lg bg-surface-2 px-2 py-1 text-xs font-bold">{e.sets}</span>
                  </button>
                  {COACH_PROFILES.some(p => p.name === e.name) && <button type="button" aria-label={`Treinar ${e.name} com câmera`} title="Treinar com câmera" onClick={() => openCoach(e.name)} className="grid w-12 shrink-0 place-items-center rounded-xl border border-border text-c-rose hover:border-c-rose/50"><Camera size={18}/></button>}
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div></details>
    </div>
  );
}
