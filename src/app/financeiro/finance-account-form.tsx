"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { BankAccount } from "@/lib/data";

const ACCOUNT_TYPES = {
  Corrente: { color: "var(--c-blue)", emoji: "🏦" },
  Poupança: { color: "var(--c-green)", emoji: "🐷" },
  Digital: { color: "var(--c-lilac)", emoji: "💳" },
  Empresarial: { color: "var(--c-amber)", emoji: "💼" },
} satisfies Record<BankAccount["type"], { color: string; emoji: string }>;

const fieldClass = "mt-1 w-full min-w-0 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-text";

export function FinanceAccountForm({ onAdd, onClose }: {
  onAdd: (account: BankAccount) => string | null;
  onClose: () => void;
}) {
  const title = useId();
  const [error, setError] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const bank = String(form.get("bank") ?? "").trim();
    const type = String(form.get("type")) as BankAccount["type"];
    const amount = String(form.get("balance") ?? "").trim();
    const balance = amount === "" ? 0 : Number(amount);
    if (!name || !bank || !Object.hasOwn(ACCOUNT_TYPES, type) || !Number.isFinite(balance)) {
      setError("Confira o nome, a instituição, o tipo e o saldo da conta.");
      return;
    }
    const result = onAdd({
      id: `acc-${crypto.randomUUID()}`, name, bank, type,
      balance: Math.round(balance * 100) / 100, ...ACCOUNT_TYPES[type],
    });
    if (result) setError(result);
    else onClose();
  };

  return (
    <motion.section
      aria-labelledby={title}
      initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}
      className="rounded-2xl border border-border bg-surface p-4 sm:p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 id={title} className="font-bold">Nova conta</h2>
          <p className="mt-0.5 text-xs text-text-muted">Cadastre a conta sem informar número de cartão ou senha.</p>
        </div>
        <button type="button" data-fin-sound="close" aria-label="Fechar cadastro de conta" onClick={onClose} className="rounded-lg p-2 text-text-muted hover:bg-surface-hover">
          <X size={17} />
        </button>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="min-w-0 text-xs font-semibold text-text-secondary">
            Nome da conta
            <input name="name" required maxLength={64} autoFocus placeholder="Ex.: Conta do dia a dia" className={fieldClass} />
          </label>
          <label className="min-w-0 text-xs font-semibold text-text-secondary">
            Instituição
            <input name="bank" required maxLength={64} placeholder="Nome do banco ou da carteira" className={fieldClass} />
          </label>
          <div className="min-w-0 text-xs font-semibold text-text-secondary">
            <label htmlFor={`${title}-type`}>Tipo da conta</label>
            <select id={`${title}-type`} name="type" className={fieldClass}>
              {Object.keys(ACCOUNT_TYPES).map(type => <option key={type}>{type}</option>)}
            </select>
          </div>
          <label className="min-w-0 text-xs font-semibold text-text-secondary">
            Saldo inicial (R$)
            <input name="balance" type="number" step=".01" min="-999999999.99" max="999999999.99" placeholder="0,00" className={fieldClass} />
          </label>
        </div>
        {error && <p role="alert" className="text-xs text-danger">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} data-fin-sound="close" className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-text-secondary hover:bg-surface-hover">Cancelar</button>
          <button type="submit" className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-fg">Salvar conta</button>
        </div>
      </form>
    </motion.section>
  );
}
