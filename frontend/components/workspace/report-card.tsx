"use client";

import { SlidersHorizontal, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { RefineDrawer } from "@/components/sigdata/refine-drawer";
import { ResultProvenance } from "@/components/sigdata/result-provenance";
import { WidgetView } from "@/components/sigdata/widget-view";
import type { AnalyticResult } from "@/lib/domain/sources";
import { editWidget } from "@/lib/panel/edit";
import { WIDGET_KIND_LABELS, usePanelStore, type PanelWidget } from "@/lib/panel/store";
import { fetchResult } from "@/lib/results/client";

/** Cartão salvo no relatório: a visualização e, recolhida, a origem dos números. */
export const ReportCard = ({ notebookId, widget }: { notebookId: string; widget: PanelWidget }) => {
  const removeWidget = usePanelStore((state) => state.removeWidget);
  const [result, setResult] = useState<AnalyticResult | null>(null);
  const [refineOpen, setRefineOpen] = useState(false);

  useEffect(() => {
    if (!widget.resultId) return;
    let cancelled = false;
    fetchResult(widget.resultId)
      .then((res) => !cancelled && setResult(res))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [widget.resultId]);

  return (
    <article
      aria-label={widget.title}
      className="group/tile flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-3 shadow-xs"
    >
      <header className="flex items-center gap-2">
        <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-foreground" title={widget.title}>
          {widget.title}
        </h3>
        <span className="shrink-0 rounded-full border border-border bg-background/60 px-1.5 py-0.5 text-[10px] text-muted-foreground">
          {WIDGET_KIND_LABELS[widget.kind]}
        </span>
        <button
          type="button"
          onClick={() => setRefineOpen(true)}
          aria-label={`Refinar ${widget.title}`}
          title="Refinar"
          className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity outline-none group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <SlidersHorizontal className="size-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => removeWidget(notebookId, widget.id)}
          aria-label={`Tirar ${widget.title} do relatório`}
          title="Tirar do relatório"
          className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity outline-none group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <Trash2 className="size-3.5" aria-hidden />
        </button>
      </header>
      <div className="max-h-80 min-w-0 flex-1 overflow-auto">
        <WidgetView kind={widget.kind} data={widget} />
      </div>
      {result ? <ResultProvenance result={result} defaultOpen={false} /> : null}
      <RefineDrawer
        open={refineOpen}
        onOpenChange={setRefineOpen}
        resultId={widget.resultId}
        initial={{ title: widget.title, kind: widget.kind, x: widget.xCol, y: widget.yCol, splitBy: widget.splitBy }}
        onApply={async (spec) => {
          const splitChanged = spec.splitBy !== widget.splitBy;
          const columnsChanged = spec.x !== widget.xCol || spec.y !== widget.yCol || splitChanged;
          const outcome = await editWidget(notebookId, widget.id, {
            titulo: spec.title !== widget.title ? spec.title : undefined,
            kind: spec.kind !== widget.kind ? spec.kind : undefined,
            x: columnsChanged && spec.x ? spec.x : undefined,
            y: columnsChanged && spec.y ? spec.y : undefined,
            splitBy: splitChanged ? (spec.splitBy ?? "") : undefined,
          });
          // "Nada para alterar" não é erro para quem só abriu e aplicou
          if (!outcome.ok && outcome.error !== "Nada para alterar.") return outcome.error;
          return null;
        }}
      />
    </article>
  );
};
