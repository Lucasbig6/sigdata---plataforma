"use client";

import { EyeOff, GripVertical, LayoutDashboard, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";
import { BLOCK_TYPE_LABELS, DASHBOARD_WIDTHS, type DashboardWidth, type NotebookBlock } from "@shared/domain/cells";
import { Button } from "@/components/ui/button";
import { useCellsStore } from "@/lib/cells/store";
import { usePanelStore, type PanelWidget } from "@/lib/panel/store";
import { cn } from "@/lib/utils";
import { OutputTable } from "./notebook/cell-output";
import { CreateDashboardButton } from "./create-dashboard-button";
import { ReportCard } from "./report-card";
import { useProjectBlocks } from "./notebook/cell-slots";
import { InputControl } from "./notebook/input-block";
import { MarkdownView } from "./notebook/text-block";
import { VizView } from "./notebook/viz-block";

const NO_CARDS: PanelWidget[] = [];

const SPAN: Record<DashboardWidth, string> = {
  3: "md:col-span-6 xl:col-span-3",
  4: "md:col-span-6 xl:col-span-4",
  6: "md:col-span-6",
  12: "md:col-span-12",
};

const WIDTH_LABELS: Record<DashboardWidth, string> = { 3: "¼", 4: "⅓", 6: "½", 12: "Inteiro" };

const TileBody = ({ projectId, block }: { projectId: string; block: NotebookBlock }) => {
  const error = useCellsStore((state) => state.errors[block.id]);
  switch (block.type) {
    case "texto":
      return <MarkdownView markdown={block.config.markdown ?? ""} />;
    case "input":
      return <InputControl projectId={projectId} block={block} />;
    case "visualizacao":
      return <VizView projectId={projectId} block={block} />;
    default:
      if (error) return <p className="font-mono text-[11px] text-destructive">{error}</p>;
      return block.result ? (
        <OutputTable result={block.result} />
      ) : (
        <p className="py-6 text-center text-xs text-muted-foreground">Execute o bloco para ver os dados.</p>
      );
  }
};

/**
 * A página como dashboard: os blocos marcados com "mostrar no dashboard" em
 * grade. Filtros continuam interativos (data app); arraste para reordenar.
 */
export const PageDashboard = ({ onOpenNotebook }: { onOpenNotebook: () => void }) => {
  const { projectId, blocks } = useProjectBlocks();
  const setLayout = useCellsStore((state) => state.setLayout);
  const run = useCellsStore((state) => state.run);
  const runningMap = useCellsStore((state) => state.running);
  const [dragId, setDragId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const savedCards = usePanelStore((state) => (projectId ? state.widgetsByNotebook[projectId] : undefined)) ?? NO_CARDS;

  const tiles = blocks
    .filter((block) => block.layout?.visible)
    .sort((a, b) => (a.layout?.order ?? 0) - (b.layout?.order ?? 0));

  if (!projectId) return null;

  const moveBefore = (draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    const order = tiles.map((tile) => tile.id).filter((id) => id !== draggedId);
    order.splice(order.indexOf(targetId), 0, draggedId);
    order.forEach((id, index) => {
      const tile = tiles.find((entry) => entry.id === id);
      if (tile?.layout && tile.layout.order !== index) void setLayout(projectId, id, { ...tile.layout, order: index });
    });
  };

  const refreshAll = async () => {
    setRefreshing(true);
    try {
      for (const block of blocks) if (block.type === "sql" && block.sql.trim()) await run(projectId, block.id);
    } finally {
      setRefreshing(false);
    }
  };

  const cards = [...savedCards].sort((a, b) => a.z - b.z);

  if (tiles.length === 0 && cards.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
          <LayoutDashboard className="size-5" aria-hidden />
        </span>
        <p className="text-sm font-medium text-foreground">O relatório ainda está vazio</p>
        <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
          Faça uma pergunta e clique em &quot;Salvar no relatório&quot; no cartão da resposta. Os blocos do notebook
          marcados com o ícone de dashboard também aparecem aqui.
        </p>
        <Button size="sm" variant="outline" onClick={onOpenNotebook}>
          Fazer uma pergunta
        </Button>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-end gap-2">
          {cards.length > 0 ? <CreateDashboardButton notebookId={projectId} /> : null}
          <Button size="sm" variant="outline" onClick={() => void refreshAll()} disabled={refreshing}>
            <RefreshCw className={cn(refreshing && "animate-spin")} aria-hidden />
            Atualizar dados
          </Button>
        </div>
        {cards.length > 0 && projectId ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {cards.map((widget) => (
              <div
                key={widget.id}
                className={widget.kind === "kpi" || widget.kind === "tabela" ? "md:col-span-12" : "md:col-span-6"}
              >
                <ReportCard notebookId={projectId} widget={widget} />
              </div>
            ))}
          </div>
        ) : null}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {tiles.map((block) => {
            const layout = block.layout!;
            const running = runningMap[block.id];
            return (
              <section
                key={block.id}
                aria-label={block.title || block.config.label || block.name}
                onDragOver={(event) => dragId && event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragId) moveBefore(dragId, block.id);
                  setDragId(null);
                }}
                className={cn(
                  "group/tile flex min-w-0 flex-col rounded-xl border border-border bg-card p-3 shadow-xs transition-opacity",
                  SPAN[layout.w],
                  dragId === block.id && "opacity-50",
                  dragId && dragId !== block.id && "ring-1 ring-primary/20",
                )}
              >
                <header className="mb-2 flex items-center gap-1.5">
                  <span
                    draggable
                    onDragStart={(event) => {
                      setDragId(block.id);
                      event.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => setDragId(null)}
                    title="Arraste para reordenar"
                    className="cursor-grab text-muted-foreground/60 opacity-0 transition-opacity group-hover/tile:opacity-100 active:cursor-grabbing"
                  >
                    <GripVertical className="size-3.5" aria-hidden />
                  </span>
                  <h3 className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                    {block.type === "input" || block.type === "texto"
                      ? ""
                      : block.title || `${BLOCK_TYPE_LABELS[block.type]} · ${block.name}`}
                  </h3>
                  {running ? <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-label="Atualizando" /> : null}
                  <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within/tile:opacity-100 group-hover/tile:opacity-100">
                    <select
                      aria-label="Largura no dashboard"
                      value={layout.w}
                      onChange={(event) =>
                        void setLayout(projectId, block.id, { ...layout, w: Number(event.target.value) as DashboardWidth })
                      }
                      className="h-6 rounded-md border border-border bg-background px-1 text-[11px] text-foreground outline-none"
                    >
                      {DASHBOARD_WIDTHS.map((w) => (
                        <option key={w} value={w}>
                          {WIDTH_LABELS[w]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void setLayout(projectId, block.id, { ...layout, visible: false })}
                      aria-label="Tirar do dashboard"
                      title="Tirar do dashboard"
                      className="grid size-6 place-items-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      <EyeOff className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </header>
                <div className={cn("min-w-0 flex-1", running && "opacity-60")}>
                  <TileBody projectId={projectId} block={block} />
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
