"use client";

import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signIn } from "@/lib/auth-client";

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha incorretos.",
  BANNED_USER: "Esta conta foi desativada. Fale com o administrador.",
  INVALID_EMAIL: "E-mail inválido.",
  TOO_MANY_REQUESTS: "Muitas tentativas. Aguarde um minuto e tente de novo.",
};

/** Mensagens cruas (rede, limite de requisições) que não chegam com um código conhecido. */
const friendlyError = (error: { code?: string; message?: string; status?: number }) => {
  if (error.code && ERROR_MESSAGES[error.code]) return ERROR_MESSAGES[error.code];
  if (error.status === 429) return ERROR_MESSAGES.TOO_MANY_REQUESTS;
  if (error.status && error.status >= 500) return "Servidor indisponível no momento. Tente novamente em instantes.";
  if (!error.status || /failed to fetch|network|load failed/i.test(error.message ?? "")) {
    return "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.";
  }
  return error.message || "Não foi possível entrar.";
};

/** Só aceita caminhos internos como destino após o login. */
const safeNext = (value: string | null) =>
  value && value.startsWith("/") && !value.startsWith("//") ? value : "/";

const fieldIcon =
  "pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-ring";
const fieldInput =
  "h-11 rounded-xl border-border bg-muted/40 pl-10 text-sm shadow-xs transition-colors hover:border-ring/40 focus-visible:bg-card";
const fieldLabel = "text-sm font-medium text-foreground";

export const LoginForm = () => {
  const next = safeNext(useSearchParams().get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await signIn.email({ email, password, rememberMe });
    if (result.error) {
      setError(friendlyError(result.error));
      setBusy(false);
      return;
    }
    // recarrega para que todos os stores comecem já com a sessão nova
    window.location.assign(next);
  };

  return (
    <div className="w-full max-w-sm duration-300 animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none">

      <h1 className="mt-5 text-3xl font-semibold tracking-tight text-foreground">Bem-vindo de volta</h1>
      <p className="mt-2 text-sm text-muted-foreground">Entre com seu e-mail e senha para acessar seus projetos.</p>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className={fieldLabel}>
            E-mail
          </label>
          <div className="group relative">
            <Mail className={fieldIcon} aria-hidden />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="voce@empresa.com"
              required
              autoFocus
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={fieldInput}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="password" className={fieldLabel}>
            Senha
          </label>
          <div className="group relative">
            <Lock className={fieldIcon} aria-hidden />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Mínimo de 8 caracteres"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`${fieldInput} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
        </div>

        <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm text-muted-foreground select-none hover:text-foreground">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
            className="size-4 cursor-pointer rounded border-input accent-primary"
          />
          Manter conectado neste dispositivo
        </label>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive duration-200 animate-in fade-in"
          >
            {error}
          </p>
        ) : null}

        <Button type="submit" size="lg" disabled={busy} className="group mt-1 h-11 rounded-xl text-sm font-semibold shadow-sm">
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {busy ? "Entrando…" : "Entrar"}
          {busy ? null : (
            <ArrowRight className="transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
          )}
        </Button>
      </form>

      <div className="mt-8 flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent">
          <ShieldCheck className="size-4 text-accent-foreground" aria-hidden />
        </span>
        <div className="text-sm">
          <p className="font-medium text-foreground">Acesso restrito</p>
          <p className="mt-0.5 text-muted-foreground">As contas são criadas pelo administrador do SIGDATA.</p>
        </div>
      </div>
    </div>
  );
};
