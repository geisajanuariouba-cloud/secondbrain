"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import {
  DollarSign,
  Plus, X, Pencil, Landmark, Eye, ArrowLeft, Volume2, VolumeX,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, SectionTitle, Badge } from "@/components/ui/card";
import {
  TRANSACTIONS, DEFAULT_ACCOUNTS, TRANSACTION_METHODS,
  type Transaction, type BankAccount, type TransactionMethod,
} from "@/lib/data";
import { todayLocalISO } from "@/lib/date-utils";
import { FinanceAccountForm } from "./finance-account-form";
import { FinanceDashboard } from "./finance-dashboard";
import { useFinanceSound } from "./finance-sound";
import { FinancePlanning } from "./finance-planning";
import { FinanceTransactions } from "./finance-transactions";
import { FinanceInvestments } from "./finance-investments";
import { DEMO_GOALS, type Goal } from "./finance-goals";
import { PLAN_KEY, VARIABLE_CATEGORIES, starterPlan, validPlan, type FinancePlan } from "./finance-plan-model";
import css from "./finance-dashboard.module.css";
import { EXAMPLE_ACCOUNTS, exampleTransactions } from "./finance-example";

const TABS = ["Visão Geral", "Investimentos", "Contas", "Planejamento", "Transações"] as const;
type Tab = typeof TABS[number];

function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function todayISO() {
  return todayLocalISO();
}

// ── Form de transação ──
interface TransactionFormProps {
  onAdd: (t: Transaction) => void;
  onClose: () => void;
  accounts: BankAccount[];
  categories: string[];
  initialType: Transaction["type"];
}
function TransactionForm({ onAdd, onClose, accounts, categories, initialType }: TransactionFormProps) {
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [type, setType] = useState<Transaction["type"]>(initialType);
  const [category, setCategory] = useState(categories[0]);
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState<TransactionMethod | "">("");
  const [account, setAccount] = useState(accounts[0]?.id ?? "");

  const inputClass =
    "w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-primary transition-colors";
  const labelClass = "block text-xs font-semibold text-text-muted mb-1";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !value) return;
    const newT: Transaction = {
      id: `t-${crypto.randomUUID()}`,
      name: name.trim(),
      value: parseFloat(value),
      type,
      category: type === "Receita" ? undefined : type === "Reserva" ? "Reserva" : type === "Investimento" ? "Investimentos" : category,
      date,
      method: method || undefined,
      account: account || undefined,
    };
    onAdd(newT);
  };

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-md)]">
      <div className="mb-4 flex items-center justify-between">
        <p className="font-bold text-sm">{initialType === "Investimento" ? "Registrar investimento" : initialType === "Reserva" ? "Registrar reserva" : "Nova transação"}</p>
        <button aria-label="Fechar nova transação" data-fin-sound="close" onClick={onClose} className="text-text-muted hover:text-text transition-colors">
          <X size={16} />
        </button>
      </div>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className={labelClass}>Nome / Descrição</label>
          <input className={inputClass} value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Mercado, Salário..." required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Valor (R$)</label>
            <input className={inputClass} type="number" min="0.01" step="0.01" value={value} onChange={e => setValue(e.target.value)} placeholder="0,00" required />
          </div>
          <div>
            <label className={labelClass}>Data</label>
            <input className={inputClass} type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Tipo</label>
          <select aria-label="Tipo da transação" className={inputClass} value={type} onChange={e => setType(e.target.value as Transaction["type"])}>
            <option>Receita</option>
            <option>Gasto fixo</option>
            <option>Gasto variável</option>
            <option value="Reserva">Aporte para reserva</option>
            <option value="Investimento">Aporte para investimentos</option>
          </select>
        </div>
        {type !== "Receita" && type !== "Reserva" && type !== "Investimento" && (
          <div>
            <label className={labelClass}>Categoria</label>
            <select className={inputClass} value={category} onChange={e => setCategory(e.target.value)}>
              {categories.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
        )}
        <label className={labelClass}>Método
          <select aria-label="Método" className={inputClass} value={method} onChange={e => setMethod(e.target.value as TransactionMethod | "")}>
            <option value="">Não informado</option>
            {TRANSACTION_METHODS.map(option => <option key={option}>{option}</option>)}
          </select>
        </label>
        {accounts.length > 0 && (
          <div>
            <label className={labelClass}>Conta</label>
            <select className={inputClass} value={account} onChange={e => setAccount(e.target.value)}>
              <option value="">Sem conta específica</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.emoji} {a.name}</option>)}
            </select>
          </div>
        )}
        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            className="flex-1 rounded-xl py-2 text-sm font-bold transition-transform hover:scale-[1.02]"
            style={{ background: "var(--primary)", color: "var(--primary-fg)" }}
          >
            Adicionar
          </button>
          <button type="button" data-fin-sound="close" onClick={onClose} className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-text-muted hover:bg-surface-hover transition-colors">
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}

// ── Contas ──
interface ContasProps {
  accounts: BankAccount[];
  onAddAccount: (account: BankAccount) => string | null;
  onUpdateBalance: (id: string, balance: number) => void;
  transactions: Transaction[];
}
function Contas({ accounts, onAddAccount, onUpdateBalance, transactions }: ContasProps) {
  const [adding, setAdding] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const closeAdd = () => { setAdding(false); addButton.current?.focus(); };
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState("");

  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);

  const txByAccount = (accId: string) =>
    transactions.filter((t) => t.account === accId).slice(0, 3);

  return (
    <div className="space-y-5">
      <Card glow>
        <div className="flex items-center gap-4">
          <div className="grid h-12 w-12 place-items-center rounded-2xl" style={{ background: "color-mix(in srgb, var(--success) 15%, transparent)", color: "var(--success)" }}>
            <Landmark size={22} />
          </div>
          <div>
            <p className="text-xs text-text-muted">Saldo total em contas</p>
            <p className="text-3xl font-extrabold tabular-nums" style={{ color: totalBalance >= 0 ? "var(--success)" : "var(--danger)" }}>
              {formatBRL(totalBalance)}
            </p>
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <button ref={addButton} type="button" aria-expanded={adding} onClick={() => setAdding(v => !v)}
          data-fin-sound={adding ? "close" : undefined}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-fg transition-opacity hover:opacity-90">
          <Plus size={16} aria-hidden="true" /> Adicionar conta
        </button>
      </div>
      <AnimatePresence>
        {adding && <FinanceAccountForm onAdd={onAddAccount} onClose={closeAdd} />}
      </AnimatePresence>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {accounts.map((acc) => {
          const recentTx = txByAccount(acc.id);
          const isEditing = editingId === acc.id;
          return (
            <Card key={acc.id}>
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl text-lg" style={{ background: `color-mix(in srgb, ${acc.color} 15%, transparent)` }}>
                    {acc.emoji}
                  </div>
                  <div>
                    <p className="text-sm font-bold">{acc.name}</p>
                    <p className="text-[11px] text-text-muted">{acc.bank} · {acc.type}</p>
                  </div>
                </div>
                <Badge color={acc.color}>{acc.type}</Badge>
              </div>

              {isEditing ? (
                <div className="flex items-center gap-2 mb-3">
                  <input
                    autoFocus
                    type="number"
                    step="0.01"
                    className="flex-1 rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-sm font-bold outline-none focus:border-primary"
                    value={editVal}
                    onChange={(e) => setEditVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") { onUpdateBalance(acc.id, parseFloat(editVal) || 0); setEditingId(null); }
                      if (e.key === "Escape") setEditingId(null);
                    }}
                  />
                  <button onClick={() => { onUpdateBalance(acc.id, parseFloat(editVal) || 0); setEditingId(null); }}
                    className="rounded-lg px-2 py-1.5 text-xs font-bold text-white" style={{ background: "var(--success)" }}>OK</button>
                  <button onClick={() => setEditingId(null)} className="text-text-muted hover:text-text"><X size={14} /></button>
                </div>
              ) : (
                <div className="flex items-center justify-between mb-3">
                  <p className="text-2xl font-extrabold tabular-nums" style={{ color: acc.balance >= 0 ? "var(--success)" : "var(--danger)" }}>
                    {formatBRL(acc.balance)}
                  </p>
                  <button onClick={() => { setEditingId(acc.id); setEditVal(String(acc.balance)); }}
                    className="rounded-lg border border-border p-1.5 text-text-muted hover:bg-surface-hover hover:text-text transition-colors">
                    <Pencil size={13} />
                  </button>
                </div>
              )}

              {recentTx.length > 0 && (
                <div className="space-y-1 border-t border-border pt-2">
                  {recentTx.map((t) => (
                    <div key={t.id} className="flex items-center justify-between text-xs">
                      <span className="truncate text-text-secondary">{t.name}</span>
                      <span className="shrink-0 font-semibold tabular-nums ml-2" style={{ color: t.type === "Receita" ? "var(--success)" : "var(--danger)" }}>
                        {t.type === "Receita" ? "+" : "-"}{formatBRL(t.value)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// ── Main ──
export function FinancePage({ example }: { example: boolean }) {
  const { enabled, toggle, play } = useFinanceSound(example);
  const [tab, setTab] = useState<Tab>("Visão Geral");
  const [composerType, setComposerType] = useState<Transaction["type"] | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [plan, setPlan] = useState<FinancePlan | null>(null);
  const [demoGoals, setDemoGoals] = useState<Goal[]>(DEMO_GOALS);
  const [planError, setPlanError] = useState(false);
  const [accounts, setAccounts] = useState<BankAccount[]>(example ? EXAMPLE_ACCOUNTS : DEFAULT_ACCOUNTS);

  useEffect(() => {
    if (example) {
      setTransactions(exampleTransactions());
      setPlan(starterPlan(true));
      return;
    }
    try {
      const saved = localStorage.getItem(PLAN_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (!validPlan(parsed)) throw new Error("invalid plan");
        setPlan(parsed);
      } else {
        const legacy = localStorage.getItem("financeiro-recorrentes-paid");
        let paid = {};
        try { paid = legacy ? JSON.parse(legacy) ?? {} : {}; } catch { /* preserve legacy key */ }
        setPlan(starterPlan(false, paid));
      }
    } catch { setPlanError(true); }

    const savedTx = localStorage.getItem("financeiro-transacoes");
    const localTx: Transaction[] = savedTx ? JSON.parse(savedTx) : [];
    const localIds = new Set(localTx.map((t) => t.id));
    const merged = [...TRANSACTIONS.filter((t) => !localIds.has(t.id)), ...localTx];
    setTransactions(merged);

    const savedAccounts = localStorage.getItem("financeiro-contas");
    if (savedAccounts) {
      try { setAccounts(JSON.parse(savedAccounts)); } catch { /* ignore */ }
    }
  }, [example]);

  useEffect(() => {
    if (!composerType) return;
    formRef.current?.scrollIntoView({ block: "nearest" });
    formRef.current?.querySelector("input")?.focus({ preventScroll: true });
  }, [composerType]);

  const handleSavePlan = (next: FinancePlan) => {
    if (!validPlan(next) || planError) return false;
    try {
      if (!example) localStorage.setItem(PLAN_KEY, JSON.stringify(next));
      setPlan(next);
      void play("done");
      return true;
    } catch { return false; }
  };

  function saveTransactions(txList: Transaction[]) {
    if (example) return;
    const mockIds = new Set(TRANSACTIONS.map((x) => x.id));
    localStorage.setItem("financeiro-transacoes", JSON.stringify(txList.filter((x) => !mockIds.has(x.id))));
  }

  const handleAddTransaction = (t: Transaction) => {
    void play("done");
    setComposerType(null);
    setTransactions((prev) => {
      const next = [t, ...prev];
      saveTransactions(next);
      return next;
    });
  };

  const handleExplainPending = (id: string, explanation: string) => {
    void play("done");
    setTransactions((prev) => {
      const next = prev.map((t) => t.id === id ? { ...t, name: explanation, pending: false } : t);
      saveTransactions(next);
      return next;
    });
  };

  const handleChangeMethod = (id: string, method?: TransactionMethod) => {
    if (method && !TRANSACTION_METHODS.includes(method)) return;
    const next = transactions.map(t => t.id === id ? { ...t, method } : t);
    saveTransactions(next);
    setTransactions(next);
    void play("done");
  };

  const handleAddAccount = (account: BankAccount) => {
    const key = (value: string) => value.trim().toLocaleLowerCase("pt-BR");
    if (accounts.some(existing => key(existing.name) === key(account.name) && key(existing.bank) === key(account.bank))) {
      return "Já existe uma conta com esse nome nessa instituição.";
    }
    const next = [account, ...accounts];
    if (!example) {
      try { localStorage.setItem("financeiro-contas", JSON.stringify(next)); }
      catch { return "Não consegui salvar a conta neste navegador. Tente novamente."; }
    }
    setAccounts(next);
    void play("done");
    return null;
  };

  const handleUpdateAccountBalance = (id: string, balance: number) => {
    void play("done");
    setAccounts((prev) => {
      const next = prev.map((a) => a.id === id ? { ...a, balance } : a);
      if (!example) localStorage.setItem("financeiro-contas", JSON.stringify(next));
      return next;
    });
  };

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: .2 }}>
    <div className={`mx-auto w-full min-w-0 max-w-[1660px] space-y-5 ${css.financeMotion}`}
      onClickCapture={(e) => {
        const control = (e.target as Element).closest<HTMLElement>("button, a");
        if (!control || control.matches('[data-fin-sound="mute"], button[type="submit"], [disabled]')) return;
        const sound = control.dataset.finSound;
        void play(sound === "switch" || sound === "close" ? sound : "click");
      }}>
      <PageHeader
        title="Financeiro"
        subtitle={example ? "Dados fictícios para testar o painel" : "Controle total do seu dinheiro"}
        icon={<DollarSign size={24} />}
        accent="var(--success)"
      />

      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" data-fin-sound="mute" aria-label="Sons do Financeiro" aria-pressed={enabled} onClick={toggle}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-hover hover:text-text">
          {enabled ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
          {enabled ? "Som ligado" : "Som desligado"}
        </button>
        <Link prefetch={false} href={example ? "/financeiro" : "/financeiro?exemplo=1"}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-hover hover:text-text">
          {example ? <ArrowLeft size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
          {example ? "Voltar ao meu financeiro" : "Ver exemplo"}
        </Link>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-border bg-surface-2/40 p-1">
        {TABS.map((t) => (
          <button
            key={t}
            data-fin-sound="switch"
            onClick={() => setTab(t)}
            aria-pressed={tab === t}
            className="relative flex-1 shrink-0 whitespace-nowrap rounded-xl px-2 py-2 text-[11px] font-semibold transition-all sm:text-sm"
            style={{ color: tab === t ? "var(--primary-fg)" : "var(--text-muted)" }}
          >
            {tab === t && (
              <motion.span
                layoutId="fin-tab"
                className="absolute inset-0 rounded-xl"
                style={{ background: "var(--primary)" }}
              />
            )}
            <span className="relative z-10">{t}</span>
          </button>
        ))}
      </div>

      <AnimatePresence>
        {composerType && (
          <motion.div ref={formRef} initial={{ opacity: 0, y: -6, scale: .99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: .99 }} transition={{ duration: .19 }}>
            <TransactionForm key={composerType} initialType={composerType} onAdd={handleAddTransaction} onClose={() => setComposerType(null)} accounts={accounts}
              categories={[...new Set([...VARIABLE_CATEGORIES,...(plan?.variable.map(v=>v.name)??[]),...(plan?.fixed.map(f=>f.category)??[])])]} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
          {tab === "Visão Geral" && (
            <FinanceDashboard transactions={transactions} accounts={accounts} plan={plan}
              onViewAccounts={() => setTab("Contas")} onViewPlanning={() => setTab("Planejamento")}
              onWalletSwipe={() => { void play("switch"); }} onNew={() => setComposerType("Gasto variável")} />
          )}
          {tab === "Transações" && <FinanceTransactions transactions={transactions} onAdd={() => setComposerType("Gasto variável")} onExplainPending={handleExplainPending} onChangeMethod={handleChangeMethod} />}
          {tab === "Investimentos" && <FinanceInvestments transactions={transactions} onAdd={setComposerType} />}
          {tab === "Contas" && (
            <Contas
              accounts={accounts}
              onAddAccount={handleAddAccount}
              onUpdateBalance={handleUpdateAccountBalance}
              transactions={transactions}
            />
          )}
          {tab === "Planejamento" && (plan ? (
            <FinancePlanning plan={plan} transactions={transactions} onSave={handleSavePlan} example={example} demoGoals={demoGoals} onDemoChange={setDemoGoals} onGoalSuccess={() => { void play("done"); }} />
          ) : <Card><p role={planError ? "alert" : undefined}>{planError ? "Não consegui carregar seu planejamento. Os dados salvos foram preservados." : "Carregando planejamento…"}</p></Card>)}
        </motion.div>
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
