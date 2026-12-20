"use client";

import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { BrandMark, OrbitArt } from "@/components/layout/brand";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { createClient } from "@/lib/supabase/client";
import { migrateLocalStorageToSupabase } from "@/lib/storage";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const router = useRouter();
  const supabase = createClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message === "Invalid login credentials" ? "Email ou senha incorretos" : error.message);
      } else {
        await migrateLocalStorageToSupabase();
        router.push("/");
        router.refresh();
      }
    } else {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setError(error.message);
      } else {
        setMessage("Conta criada! Verifique seu email para confirmar o cadastro.");
      }
    }
    setLoading(false);
  };

  return (
    <div className="sb-login">
      <aside className="sb-login-art" aria-label="Second Brain">
        <OrbitArt />
        <div className="flex items-center gap-3"><BrandMark /><span className="font-semibold tracking-tight">Second Brain</span></div>
        <div>
          <p className="sb-eyebrow mb-3">Espaço pessoal</p>
          <p className="sb-display">Tudo no seu lugar.</p>
        </div>
        <p className="hidden text-sm text-text-secondary md:block">Rotina, estudos e vida, lado a lado.</p>
      </aside>
      <div className="sb-login-panel">
        <div className="sb-login-theme"><ThemeToggle /></div>
        <div className="w-full max-w-sm">
          <div className="mb-7">
            <p className="sb-eyebrow mb-3">Seu caderno digital</p>
            <h1 className="sb-display">{mode === "login" ? "Bem-vinda." : "Criar conta."}</h1>
            <p className="mt-3 text-sm text-text-secondary">
              {mode === "login" ? "Entre para abrir seu Second Brain." : "Preencha os dados abaixo para criar sua conta."}
            </p>
          </div>
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-sm)] sm:p-6">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-text-secondary">E-mail</label>
            <input
              id="login-email"
              autoComplete="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="seu@email.com"
              className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-text-secondary">Senha</label>
            <div className="relative">
              <input
                id="login-password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2.5 pr-10 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted transition-colors hover:text-text"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-xs font-medium text-danger">{error}</p>
          )}
          {message && (
            <p role="status" className="rounded-xl bg-success/10 px-3 py-2 text-xs font-medium text-success">{message}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="sb-action"
          >
            {loading ? "Aguarde…" : mode === "login" ? "Entrar" : "Criar conta"}
            {!loading && <ArrowRight aria-hidden="true" size={16} />}
          </button>

          <p className="text-center text-xs text-text-muted">
            {mode === "login" ? "Não tem conta? " : "Já tem conta? "}
            <button
              type="button"
              onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); setMessage(""); }}
              className="font-semibold text-primary hover:underline"
            >
              {mode === "login" ? "Criar conta" : "Entrar"}
            </button>
          </p>
        </form>
        </div>
      </div>
    </div>
  );
}
