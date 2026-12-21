"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { Check, Trophy, X } from "lucide-react";
import css from "./finance-goals.module.css";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const colors = ["#ed9b51", "#ffd064", "#7ec5a2", "#f38492", "#8c86eb", "#64b9dc"];
const confetti = Array.from({ length: 48 }, (_, i) => {
  const side = i % 2 ? -1 : 1;
  const magnitude = 55 + ((i * 37) % 198);
  return {
    "--confetti-color": colors[i % colors.length],
    "--confetti-x": `clamp(-43vw, ${side * magnitude}px, 43vw)`,
    "--confetti-top": `${-48 - ((i * 53) % 175)}px`,
    "--confetti-end": `${68 + ((i * 29) % 145)}px`,
    "--confetti-spin": `${side * (130 + ((i * 97) % 620))}deg`,
    "--confetti-delay": `${(i * 17) % 135}ms`,
    "--confetti-duration": `${930 + ((i * 29) % 530)}ms`,
  } as CSSProperties;
});

export function FinanceGoalCelebration({ name, target, saved, onDismiss }: {
  name: string; target: number; saved: number; onDismiss: () => void;
}) {
  const headline = useId();
  const details = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const modal = dialog.current;
    if (modal && !modal.open) modal.showModal();
    action.current?.focus({ preventScroll: true });
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  const dismiss = () => {
    if (timer.current !== null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { onDismiss(); return; }
    setLeaving(true);
    timer.current = setTimeout(onDismiss, 180);
  };

  return (
    <dialog ref={dialog} className={css.celebration} data-leaving={leaving} aria-labelledby={headline} aria-describedby={details}
      onCancel={e => { e.preventDefault(); dismiss(); }}
      onClick={e => { if (e.target === e.currentTarget) dismiss(); }}>
      <div className={css.celebrationBody}>
        <div className={css.confetti} aria-hidden="true">
          {confetti.map((style, i) => <i key={i} style={style} />)}
        </div>
        <button type="button" className={css.celebrateClose} aria-label="Fechar comemoração" data-fin-sound="close" onClick={dismiss}><X size={20}/></button>
        <div className={css.trophy} aria-hidden="true"><Trophy size={35} strokeWidth={1.6}/></div>
        <p className={css.celebrateTag}>Meta financeira</p>
        <h2 id={headline}>Meta alcançada!</h2>
        <p className={css.celebrateName}>{name}</p>
        <div className={css.celebrateValue}>
          <strong>{brl.format(saved)}</strong>
          <span>{saved > target ? `guardados para uma meta de ${brl.format(target)}` : "guardados para essa meta"}</span>
        </div>
        <p id={details} className={css.celebrateDetail}>Você juntou o que precisava. Vale comemorar essa conquista!</p>
        <button ref={action} type="button" className={css.celebrateAction} data-fin-sound="close" onClick={dismiss}><Check size={17} aria-hidden="true"/> Voltar ao planejamento</button>
      </div>
    </dialog>
  );
}
