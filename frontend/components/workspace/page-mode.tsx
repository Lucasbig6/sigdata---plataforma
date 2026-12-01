"use client";

import { BookOpenText, LayoutDashboard } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

export type PageMode = "notebook" | "dashboard";

/** Modo da página do projeto, na URL (?modo=dashboard): o link abre direto na visão certa. */
export const usePageMode = () => {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const mode: PageMode = params.get("modo") === "dashboard" ? "dashboard" : "notebook";
  const setMode = (next: PageMode) => {
    const query = new URLSearchParams(params.toString());
    if (next === "dashboard") query.set("modo", "dashboard");
    else query.delete("modo");
    router.replace(`${pathname}?${query.toString()}`);
  };
  return { mode, setMode };
};

const MODES: { id: PageMode; label: string; icon: typeof BookOpenText }[] = [
  { id: "notebook", label: "Perguntar", icon: BookOpenText },
  { id: "dashboard", label: "Relatório", icon: LayoutDashboard },
];

/** Alterna a mesma página entre perguntar (agente + blocos) e o relatório (cartões salvos em grade). */
export const PageModeToggle = () => {
  const { mode, setMode } = usePageMode();
  return (
    <div role="tablist" aria-label="Modo da página" className="flex shrink-0 items-center rounded-lg border border-border bg-muted/40 p-0.5">
      {MODES.map((entry) => (
        <button
          key={entry.id}
          type="button"
          role="tab"
          aria-selected={mode === entry.id}
          onClick={() => setMode(entry.id)}
          className={cn(
            "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
            mode === entry.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <entry.icon className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">{entry.label}</span>
        </button>
      ))}
    </div>
  );
};
