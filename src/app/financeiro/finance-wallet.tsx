"use client";

import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { ChevronLeft, ChevronRight, Nfc, RotateCw, WalletCards } from "lucide-react";
import type { BankAccount } from "@/lib/data";
import css from "./finance-dashboard.module.css";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const finishes = ["#af4f25", "#386553", "#38587a", "#643f73", "#775329"];
type Props = { accounts: BankAccount[]; onSwipe?: () => void };

export function FinanceWallet({ accounts, onSwipe }: Props) {
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const ignoreClick = useRef(false);
  const count = accounts.length;
  if (!count) return <p className={css.placeholder}>Nenhuma conta cadastrada.</p>;
  const index = position % count;
  const front = accounts[index];
  const select = (i: number) => { setPosition((i + count) % count); setFlipped(false); };
  const tone = (i: number) => finishes[i % finishes.length];
  const tilt = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    e.currentTarget.style.setProperty("--tilt-x", `${(0.5 - y) * 9}deg`);
    e.currentTarget.style.setProperty("--tilt-y", `${(x - 0.5) * 12}deg`);
    e.currentTarget.style.setProperty("--glare-x", `${x * 100}%`);
    e.currentTarget.style.setProperty("--glare-y", `${y * 100}%`);
  };

  return (
    <>
      <div className={css.walletStack} data-stacked={Math.min(count - 1, 2)}
        onPointerDown={e => {
          if (e.pointerType !== "touch") { ignoreClick.current = false; return; }
          touch.current = { x: e.clientX, y: e.clientY };
          ignoreClick.current = false;
        }}
        onPointerCancel={() => { touch.current = null; ignoreClick.current = false; }}
        onPointerUp={e => {
          const start = touch.current; touch.current = null;
          if (e.pointerType !== "touch" || !start || count <= 1) return;
          const dx = e.clientX - start.x, dy = e.clientY - start.y;
          if (Math.abs(dx) >= 38 && Math.abs(dx) > Math.abs(dy) * 1.35) {
            ignoreClick.current = true;
            select(index + (dx < 0 ? 1 : -1));
            onSwipe?.();
          }
        }}>
        {[2, 1].filter(offset => count > offset).map(offset => {
          const next = (index + offset) % count;
          return <button key={accounts[next].id} type="button" className={css.walletPeek} data-layer={offset}
            style={{ "--wallet-ink": tone(next) } as CSSProperties} onClick={() => {
              if (ignoreClick.current) { ignoreClick.current = false; return; }
              select(next);
            }} aria-label={`Selecionar ${accounts[next].name}`}>
            <span>{accounts[next].bank}</span><WalletCards size={14} aria-hidden="true" />
          </button>;
        })}
        <button type="button" key={front.id} className={css.walletFront} data-flipped={flipped}
          style={{ "--wallet-ink": tone(index) } as CSSProperties}
          aria-expanded={flipped} aria-label={flipped ? `Voltar à frente: ${front.name}` : `Virar cartão: ${front.name}, saldo ${brl.format(front.balance)}`}
          onClick={() => {
            if (ignoreClick.current) { ignoreClick.current = false; return; }
            setFlipped(v => !v);
          }}
          onPointerMove={tilt} onPointerLeave={e => {
            e.currentTarget.style.setProperty("--tilt-x", "0deg");
            e.currentTarget.style.setProperty("--tilt-y", "0deg");
            e.currentTarget.style.removeProperty("--glare-x");
            e.currentTarget.style.removeProperty("--glare-y");
          }}>
          <span className={css.walletTilt}>
            <span className={css.walletFlip}>
              <span className={css.walletFace} aria-hidden={flipped}>
                <span className={css.walletLine}><strong>{front.bank}</strong><WalletCards size={20} aria-hidden="true" /></span>
                <span className={css.walletChipRow}>
                  <svg viewBox="0 0 40 30" className={css.walletChip} aria-hidden="true"><path d="M5 1h30a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4Z" fill="#d8d2bd" stroke="#e9e3cf"/><path d="M1 11h12m14 0h12M1 20h12m14 0h12M15 1v5l-3 4v11l3 4v4M25 1v5l3 4v11l-3 4v4" fill="none" stroke="#6b604c" strokeWidth=".85"/></svg>
                  <Nfc size={19} strokeWidth={1.5} aria-hidden="true" />
                </span>
                <span className={css.walletLine}><span className={css.walletAmount}><small>{front.name}</small><strong>{brl.format(front.balance)}</strong></span><span className={css.walletType}>{front.type}</span></span>
              </span>
              <span className={`${css.walletFace} ${css.walletFaceBack}`} aria-hidden={!flipped}>
                <span className={css.walletLine}><strong>Detalhes da conta</strong><RotateCw size={16} aria-hidden="true"/></span>
                <span className={css.walletStripe} aria-hidden="true" />
                <span className={css.walletLine}><span className={css.walletAmount}><small>{front.name} · {front.type}</small><strong>{brl.format(front.balance)}</strong></span></span>
                <span className={css.walletNote}>Saldo cadastrado no Financeiro</span>
              </span>
            </span>
          </span>
        </button>
      </div>
      <div className={css.pager}>
        <span aria-live="polite">{count > 1 ? `${index + 1} / ${count}` : "1 conta"}</span>
        <small>Toque para virar</small>
        {count > 1 && <div>
          <button type="button" aria-label="Conta anterior" onClick={() => select(index - 1)}><ChevronLeft size={17}/></button>
          <button type="button" aria-label="Próxima conta" onClick={() => select(index + 1)}><ChevronRight size={17}/></button>
        </div>}
      </div>
    </>
  );
}
