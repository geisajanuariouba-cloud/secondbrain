"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Pencil, Plus, Sparkles, Target } from "lucide-react";
import css from "./finance-goals.module.css";
import { FinanceGoalCelebration } from "./finance-goal-celebration";

export type Goal = { id: string; name: string; target: number; percent: number; saved: number };
type Editor = { type: "goal"; id?: string } | { type: "deposit"; id: string };
const KEY = "finance-goals-v1";
export const DEMO_GOALS: Goal[] = [
  { id: "demo-trip", name: "Viagem de férias", target: 3000, percent: 12, saved: 2875 },
  { id: "demo-reserve", name: "Reserva de emergência", target: 10000, percent: 15, saved: 4160 },
];
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const percentFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const cents = (v: number) => Math.round(v * 100) / 100;
const isMoney = (v: number) => Number.isFinite(v) && v >= 0 && v <= 999999999.99;
function validGoal(value: unknown): value is Goal {
  const g = value as Goal | null;
  return !!g && typeof g.id === "string" && typeof g.name === "string" && !!g.name.trim() &&
    isMoney(g.target) && g.target > 0 && isMoney(g.saved) && Number.isFinite(g.percent) && g.percent >= 0 && g.percent <= 100;
}

export function FinanceGoals({ example, income, onSuccess, demoGoals, onDemoChange }: { example: boolean; income: number | null; onSuccess: () => void; demoGoals: Goal[]; onDemoChange: (goals: Goal[]) => void }) {
  const heading = useId();
  const formHeading = useId();
  const [savedGoals, setSavedGoals] = useState<Goal[]>([]);
  const goals = example ? demoGoals : savedGoals;
  const [loadError, setLoadError] = useState(false);
  const [ready, setReady] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [celebrate, setCelebrate] = useState<Goal | null>(null);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    setEditor(null); setNotice(""); setError(""); setCelebrate(null);
    try {
      if (!example) {
        const loaded: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
        if (!Array.isArray(loaded) || !loaded.every(validGoal)) throw new Error("invalid goals");
        setSavedGoals(loaded);
      }
      setLoadError(false);
      setReady(true);
    } catch { setLoadError(true); setReady(false); }
  }, [example]);

  const dismissCelebration = () => {
    const id = celebrate?.id;
    setCelebrate(null);
    requestAnimationFrame(() => {
      const button = [...(section.current?.querySelectorAll<HTMLButtonElement>("[data-goal-record]") ?? [])].find(el => el.dataset.goalRecord === id);
      button?.focus({ preventScroll: true });
    });
  };

  const editing = editor?.id ? goals.find(g => g.id === editor.id) : undefined;
  const availableIncome = income !== null && Number.isFinite(income) && income > 0 ? income : null;
  const totalPercent = goals.filter(g => g.saved < g.target).reduce((sum, g) => sum + g.percent, 0);

  const open = (next: Editor) => { setEditor(next); setError(""); setNotice(""); };
  const close = () => { setEditor(null); setError(""); };
  function commit(next: Goal[], message: string, finished?: Goal) {
    try { if (!example) localStorage.setItem(KEY, JSON.stringify(next)); }
    catch { setError("Não consegui salvar. Tente novamente."); return; }
    if (example) onDemoChange(next); else setSavedGoals(next);
    close();
    setNotice(finished ? `Meta alcançada: ${finished.name}!` : message);
    if (finished) setCelebrate(finished);
    onSuccess();
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editor || !ready) return;
    const form = new FormData(e.currentTarget);
    if (editor.type === "deposit" && editing) {
      const amount = cents(Number(form.get("amount")));
      const saved = cents(editing.saved + amount);
      if (!isMoney(amount) || !isMoney(saved) || amount <= 0) { setError("Informe um valor maior que zero."); return; }
      const next = { ...editing, saved };
      const finished = editing.saved < editing.target && next.saved >= next.target ? next : undefined;
      commit(goals.map(g => g.id === next.id ? next : g), "Valor guardado registrado.", finished);
      return;
    }
    const name = String(form.get("name") ?? "").trim();
    const target = cents(Number(form.get("target")));
    const percent = cents(Number(form.get("percent")));
    if (!name || !isMoney(target) || target <= 0 || !Number.isFinite(percent) || percent < 0 || percent > 100) {
      setError("Confira o nome, o valor da meta e a porcentagem de 0 a 100%.");
      return;
    }
    const goal: Goal = { id: editing?.id ?? crypto.randomUUID(), name, target, percent, saved: editing?.saved ?? 0 };
    // A projected contribution never changes the saved amount; only the deposit action can do that.
    commit(editing ? goals.map(g => g.id === goal.id ? goal : g) : [...goals, goal], editing ? "Meta atualizada." : "Meta adicionada.");
  }

  return <section ref={section} className={css.section} aria-labelledby={heading}>
    <header className={css.heading}>
      <div><h2 id={heading}><Target size={19} aria-hidden="true"/> Metas financeiras</h2><p>Planeje quanto separar e registre só o que já guardou.</p></div>
      <button disabled={!ready} className={css.primary} type="button" onClick={() => open({ type: "goal" })}><Plus size={16} aria-hidden="true"/> Adicionar meta</button>
    </header>
    <p className={css.notice} role="status">{notice}</p>
    {loadError && <p className={css.warning} role="alert">Não consegui carregar as metas. Os dados salvos foram preservados.</p>}
    {totalPercent > 100.001 && <p className={css.warning}>As metas em andamento somam {percentFmt.format(totalPercent)}% da renda estimada. Revise as porcentagens se quiser mantê-las dentro de 100%.</p>}
    <AnimatePresence initial={false}>
      {editor && <motion.form key={`${editor.type}-${editor.id ?? "new"}`} className={css.form} aria-labelledby={formHeading} onSubmit={submit}
        initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
        onKeyDown={e => { if (e.key === "Escape") close(); }}>
        <h3 id={formHeading}>{editor.type === "deposit" ? `Registrar valor guardado: ${editing?.name ?? ""}` : editing ? "Editar meta" : "Nova meta"}</h3>
        <div className={css.fields}>
          {editor.type === "deposit" ? <label>Valor guardado agora (R$)<input autoFocus name="amount" type="number" min=".01" step=".01" max="999999999.99" required /></label> : <>
            <label>Nome da meta<input autoFocus name="name" required maxLength={70} defaultValue={editing?.name} /></label>
            <label>Valor da meta (R$)<input name="target" type="number" min=".01" step=".01" max="999999999.99" defaultValue={editing?.target} required /></label>
            <label>Porcentagem da renda estimada (%)<input name="percent" type="number" min="0" max="100" step=".01" defaultValue={editing?.percent ?? 0} required /></label>
          </>}
        </div>
        {editor.type === "deposit" && <p>Esse registro não movimenta dinheiro nem cria um lançamento.</p>}
        {error && <p className={css.warning} role="alert">{error}</p>}
        <div className={css.actions}><button type="button" data-fin-sound="close" onClick={close}>Cancelar</button><button type="submit" className={css.primary}>{editor.type === "deposit" ? "Registrar valor" : "Salvar meta"}</button></div>
      </motion.form>}
    </AnimatePresence>
    {ready && goals.length === 0 && <p className={css.empty}>Nenhuma meta cadastrada ainda.</p>}
    <div className={css.grid}>
      {goals.map(g => {
        const reached = g.saved >= g.target;
        const amount = availableIncome === null ? null : cents(availableIncome * g.percent / 100);
        const progress = Math.min(100, Math.max(0, g.saved / g.target * 100));
        return <article key={g.id} className={css.goal} data-celebrating={celebrate?.id === g.id}>
          <div className={css.goalTitle}><h3>{g.name}</h3><button type="button" title="Editar meta" aria-label={`Editar meta: ${g.name}`} onClick={() => open({ type: "goal", id: g.id })}><Pencil size={15} aria-hidden="true"/></button></div>
          <div className={css.amount}><strong>{brl.format(g.saved)}</strong><span>guardados de {brl.format(g.target)}</span></div>
          <div role="progressbar" aria-label={`Progresso de ${g.name}`} aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} className={css.track}><span style={{width: `${progress}%`}}/></div>
          <p><strong>{percentFmt.format(g.percent)}%</strong> da renda estimada{amount !== null && <> · <strong>{brl.format(amount)}/mês projetados</strong></>}</p>
          {amount === null && g.percent > 0 && <p>Sem renda estimada para calcular a projeção.</p>}
          {reached && <p className={css.reached}><Sparkles size={15} aria-hidden="true"/> Meta alcançada</p>}
          <button type="button" className={css.record} data-goal-record={g.id} aria-label={`Registrar valor guardado: ${g.name}`} onClick={() => open({ type: "deposit", id: g.id })}>Registrar valor guardado</button>
        </article>;
      })}
    </div>
    {celebrate && <FinanceGoalCelebration name={celebrate.name} target={celebrate.target} saved={celebrate.saved} onDismiss={dismissCelebration}/>}
  </section>;
}
