"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { HeaderTab } from "@/components/sigdata/app-header";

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

const MODES: { id: PageMode; label: string }[] = [
  { id: "notebook", label: "Perguntar" },
  { id: "dashboard", label: "Relatório" },
];

/** Abas do projeto: a mesma página em dois modos, perguntar (agente + blocos) ou relatório (cartões salvos). */
export const PageTabs = () => {
  const { mode, setMode } = usePageMode();
  return (
    <>
      {MODES.map((entry) => (
        <HeaderTab key={entry.id} active={mode === entry.id} onClick={() => setMode(entry.id)}>
          {entry.label}
        </HeaderTab>
      ))}
    </>
  );
};
