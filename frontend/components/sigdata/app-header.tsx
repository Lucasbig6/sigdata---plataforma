"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useCan } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

const tabClass = (active: boolean, dashed: boolean) =>
  cn(
    "flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
    active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
    dashed && "border border-dashed border-border font-medium",
  );

/** Aba do cabeçalho: link (href) ou botão (onClick). */
export const HeaderTab = ({
  href,
  onClick,
  active = false,
  dashed = false,
  children,
}: {
  href?: string;
  onClick?: () => void;
  active?: boolean;
  dashed?: boolean;
  children: ReactNode;
}) =>
  href ? (
    <Link href={href} aria-current={active ? "page" : undefined} className={tabClass(active, dashed)}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} aria-current={active ? "page" : undefined} className={tabClass(active, dashed)}>
      {children}
    </button>
  );

/** Área do analista (fontes, datasets, editor SQL): fora do caminho de quem só pergunta. */
export const DadosTab = ({ active = false }: { active?: boolean }) => {
  const canManage = useCan("analista");
  if (!canManage) return null;
  return (
    <HeaderTab href="/fontes-de-dados" active={active} dashed>
      Dados
      <span className="rounded-full border border-border px-1.5 text-[10px] font-semibold text-muted-foreground">analista</span>
    </HeaderTab>
  );
};

/**
 * Cabeçalho único do SIGDATA: logo, nome do projeto (quando há), abas e, à
 * direita, ações da tela + tema + conta.
 */
export const AppHeader = ({
  title,
  tabs,
  actions,
}: {
  title?: ReactNode;
  tabs?: ReactNode;
  actions?: ReactNode;
}) => (
  <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-5 gap-y-2 border-b border-border bg-card px-5 py-2">
    <Link
      href="/"
      aria-label="SIGDATA — página inicial"
      className="flex shrink-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      <Logo className="h-10 w-auto" />
    </Link>
    {title ? <div className="flex min-w-0 max-w-xs items-center gap-2 lg:max-w-md">{title}</div> : null}
    {tabs ? (
      <nav aria-label="Áreas" className="flex items-center gap-1">
        {tabs}
      </nav>
    ) : null}
    <div className="ml-auto flex items-center gap-2">
      {actions}
      <ThemeToggle />
      <UserMenu />
    </div>
  </header>
);
