"use client";

import { useMemo } from "react";
import type { NotebookBlock } from "@shared/domain/cells";
import { WIDGET_KINDS } from "@shared/panel";
import { WidgetView } from "@/components/sigdata/widget-view";
import { useCellsStore } from "@/lib/cells/store";
import { WIDGET_KIND_LABELS } from "@/lib/panel/store";
import { checkResultFor, widgetDataFromResult } from "@/lib/results/client";
import { BlockFrame } from "./block-frame";

const EMPTY: NotebookBlock[] = [];

const selectClass =
  "h-7 min-w-0 rounded-md border border-border bg-background px-1.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

/** Desenho da visualização (usado no notebook e no dashboard). */
export const VizView = ({ projectId, block }: { projectId: string; block: NotebookBlock }) => {
  const blocks = useCellsStore((state) => state.cellsByProject[projectId]) ?? EMPTY;
  const from = blocks.find((entry) => entry.id === block.config.fromBlockId);
  const kind = block.config.kind ?? "barras";
  const result = from?.result ?? null;

  const view = useMemo(() => {
    if (!result) return null;
    const cols = { x: block.config.x || undefined, y: block.config.y || undefined };
    const problem = checkResultFor(result, kind, cols);
    return problem ? { problem } : { data: widgetDataFromResult(result, kind, cols) };
  }, [result, kind, block.config.x, block.config.y]);

  if (!from) return <p className="py-6 text-center text-xs text-muted-foreground">Escolha o bloco SQL de origem.</p>;
  if (!view) {
    return (
      <p className="py-6 text-center text-xs text-muted-foreground">
        Execute o bloco <span className="font-mono text-foreground">{from.name}</span> para ver o gráfico.
      </p>
    );
  }
  if ("problem" in view) {
    return <p className="py-6 text-center text-xs text-muted-foreground">Não dá para desenhar: {view.problem}</p>;
  }
  return <WidgetView kind={kind} data={view.data} />;
};

/** Bloco de visualização: gráfico sem código sobre o resultado de um bloco SQL. */
export const VizBlock = ({ projectId, block }: { projectId: string; block: NotebookBlock }) => {
  const blocks = useCellsStore((state) => state.cellsByProject[projectId]) ?? EMPTY;
  const edit = useCellsStore((state) => state.edit);
  const sqlBlocks = blocks.filter((entry) => entry.type === "sql");
  const from = sqlBlocks.find((entry) => entry.id === block.config.fromBlockId);
  const columns = from?.result?.columns ?? [];
  const set = (config: NotebookBlock["config"]) => edit(projectId, block.id, { config });

  return (
    <BlockFrame projectId={projectId} block={block} titlePlaceholder="Título do gráfico">
      <div className="flex flex-wrap items-center gap-2 border-b border-border/70 px-3 py-2 text-[11px] text-muted-foreground">
        <label className="flex items-center gap-1">
          Dados
          <select
            className={selectClass}
            value={block.config.fromBlockId ?? ""}
            onChange={(event) => set({ fromBlockId: event.target.value || null, x: "", y: "" })}
          >
            <option value="">—</option>
            {sqlBlocks.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
                {entry.title ? ` · ${entry.title}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1">
          Tipo
          <select
            className={selectClass}
            value={block.config.kind ?? "barras"}
            onChange={(event) => set({ kind: event.target.value as NotebookBlock["config"]["kind"] })}
          >
            {WIDGET_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {WIDGET_KIND_LABELS[kind]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1">
          Categoria
          <select className={selectClass} value={block.config.x ?? ""} onChange={(event) => set({ x: event.target.value })}>
            <option value="">automática</option>
            {columns.map((column) => (
              <option key={column.name} value={column.name}>
                {column.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1">
          Valor
          <select className={selectClass} value={block.config.y ?? ""} onChange={(event) => set({ y: event.target.value })}>
            <option value="">automático</option>
            {columns
              .filter((column) => column.kind === "numero")
              .map((column) => (
                <option key={column.name} value={column.name}>
                  {column.name}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className="px-3 py-2.5">
        <VizView projectId={projectId} block={block} />
      </div>
    </BlockFrame>
  );
};
