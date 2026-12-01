"use client";

import { Check, ChevronDown, Code2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCan } from "@/lib/auth-client";
import { useDatasetsStore } from "@/lib/datasets/store";
import { isWorkspaceSource } from "@/lib/domain/sources";
import { useNotebooksStore } from "@/lib/notebooks/store";

const nf = new Intl.NumberFormat("pt-BR");

/** Dataset ativo do projeto, no cabeçalho: o agente e os blocos SQL trabalham sobre ele. */
export const DatasetPicker = () => {
  const router = useRouter();
  const projectId = useSearchParams().get("notebook");
  const hydrate = useDatasetsStore((state) => state.hydrate);
  const datasets = useDatasetsStore((state) => state.datasets);
  const activeId = useNotebooksStore(
    (state) => state.notebooks.find((notebook) => notebook.id === projectId)?.sourceId ?? null,
  );
  const setNotebookSource = useNotebooksStore((state) => state.setNotebookSource);
  const canManage = useCan("analista");
  const ready = datasets.filter(isWorkspaceSource);
  const active = ready.find((dataset) => dataset.id === activeId);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Escolher o dataset do projeto"
        className="inline-flex h-8 max-w-56 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <span className="truncate">{active ? active.name : "Escolher dataset"}</span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <p className="px-2 py-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Dataset do projeto</p>
        {ready.length === 0 ? (
          <p className="px-2 py-2 text-xs text-muted-foreground">
            Nenhum dataset disponível. {canManage ? "Crie um no editor SQL." : "Peça a um analista para criar um."}
          </p>
        ) : (
          ready.map((dataset) => {
            const rows = dataset.tables.reduce((sum, table) => sum + (table.rowCount ?? 0), 0);
            return (
              <DropdownMenuItem
                key={dataset.id}
                disabled={!projectId}
                onClick={() => projectId && setNotebookSource(projectId, dataset.id === activeId ? null : dataset.id)}
                className="items-start gap-2"
              >
                <Check className={dataset.id === activeId ? "mt-0.5 size-3.5 text-primary" : "mt-0.5 size-3.5 opacity-0"} aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate text-sm">{dataset.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {rows > 0 ? `${nf.format(rows)} linhas` : `${dataset.tables.length} tabela(s)`}
                  </span>
                </span>
              </DropdownMenuItem>
            );
          })
        )}
        {canManage ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push("/fontes-de-dados/editor")}>
              <Code2 className="size-3.5 text-muted-foreground" aria-hidden />
              Novo dataset no editor SQL
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
