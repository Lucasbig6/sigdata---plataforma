"use client";

import { ChevronRight, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useDatasetsStore } from "@/lib/datasets/store";
import type { AnalyticResult } from "@/lib/domain/sources";
import { cn } from "@/lib/utils";

const formatDate = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");

const Tag = ({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "safe" }) => (
  <span
    className={cn(
      "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px]",
      tone === "safe"
        ? "border-primary/30 bg-primary/10 text-foreground"
        : "border-border bg-background text-muted-foreground",
    )}
  >
    {children}
  </span>
);

/**
 * "Como cheguei nisso": de onde vieram os números de um cartão de análise. O
 * usuário confere o dataset, a data da carga, quantas linhas foram lidas, a
 * consulta executada e o que foi ocultado do provedor de IA por conter dado pessoal.
 */
export const ResultProvenance = ({ result, defaultOpen = true }: { result: AnalyticResult; defaultOpen?: boolean }) => {
  const [showQuery, setShowQuery] = useState(defaultOpen);
  const hydrate = useDatasetsStore((state) => state.hydrate);
  const source = useDatasetsStore((state) => state.datasets.find((dataset) => dataset.id === result.sourceId));
  const protectedCount = result.protectedColumns?.length ?? 0;

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <div className="space-y-2 rounded-lg border border-border/70 bg-muted/30 p-2.5" aria-label="Como cheguei nisso">
      <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">Como cheguei nisso</p>
      <div className="flex flex-wrap gap-1.5">
        {source ? <Tag>Dataset: {source.name}</Tag> : null}
        {source ? <Tag>Carga: {formatDate(source.updatedAt)}</Tag> : null}
        <Tag>
          {result.rowCount.toLocaleString("pt-BR")} linha(s){result.truncated ? " (limitado)" : ""}
        </Tag>
        <Tag>Executada em {new Date(result.createdAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</Tag>
        {protectedCount > 0 ? (
          <Tag tone="safe">
            <ShieldCheck className="size-3" aria-hidden />
            {protectedCount} coluna(s) com dados pessoais ocultada(s) da IA
          </Tag>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => setShowQuery((value) => !value)}
        aria-expanded={showQuery}
        className="inline-flex items-center gap-1 text-[11px] font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <ChevronRight className={cn("size-3 transition-transform", showQuery && "rotate-90")} aria-hidden />
        {showQuery ? "Ocultar a consulta executada" : "Ver a consulta executada"}
      </button>
      {showQuery ? (
        <pre className="max-h-40 overflow-auto rounded-lg bg-muted/60 p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-foreground">
          {result.sql}
        </pre>
      ) : null}
    </div>
  );
};
