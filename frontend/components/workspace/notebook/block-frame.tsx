"use client";

import { useAuiState } from "@assistant-ui/react";
import { ArrowDown, ArrowUp, LayoutDashboard, MoreHorizontal, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  BLOCK_TYPE_LABELS,
  defaultDashboardWidth,
  type NotebookBlock,
} from "@shared/domain/cells";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { canMove, moveBlock, type ThreadMessage } from "@/lib/cells/order";
import { useCellsStore } from "@/lib/cells/store";
import { cn } from "@/lib/utils";
import { CellShell } from "./cell-shell";

const EMPTY: NotebookBlock[] = [];

/** Nome de variável do bloco (tabela para SQL, {{nome}} para filtro), editável no lugar. */
const NameChip = ({ projectId, block }: { projectId: string; block: NotebookBlock }) => {
  const rename = useCellsStore((state) => state.rename);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = block.type === "input" ? `{{${block.name}}}` : block.name;

  const commit = () => {
    const next = (draft ?? "").trim().toLowerCase();
    setDraft(null);
    if (!next || next === block.name) return;
    rename(projectId, block.id, next)
      .then(() => setError(null))
      .catch((err: Error) => setError(err.message));
  };

  if (draft !== null) {
    return (
      <input
        autoFocus
        value={draft}
        maxLength={40}
        aria-label="Nome da variável do bloco"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") commit();
          if (event.key === "Escape") setDraft(null);
        }}
        className="h-5 w-32 rounded border border-ring bg-background px-1 font-mono text-[11px] text-foreground outline-none"
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setDraft(block.name)}
      title={error ?? (block.type === "sql" ? "Use este nome como tabela em outros blocos SQL" : "Use no SQL como {{nome}}")}
      className={cn(
        "rounded px-1 font-mono text-[11px] outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50",
        error ? "text-destructive" : "text-primary/90",
      )}
    >
      {shown}
    </button>
  );
};

/**
 * Moldura de um bloco no notebook: tipo, nome, título e ações (mover entre as
 * perguntas ao agente, mostrar no dashboard da página, excluir).
 */
export const BlockFrame = ({
  projectId,
  block,
  gutter,
  titlePlaceholder,
  headerExtra,
  children,
}: {
  projectId: string;
  block: NotebookBlock;
  gutter?: ReactNode;
  /** Sem placeholder o bloco não tem título (texto e filtro). */
  titlePlaceholder?: string;
  headerExtra?: ReactNode;
  children: ReactNode;
}) => {
  const blocks = useCellsStore((state) => state.cellsByProject[projectId]) ?? EMPTY;
  const edit = useCellsStore((state) => state.edit);
  const reorder = useCellsStore((state) => state.reorder);
  const setLayout = useCellsStore((state) => state.setLayout);
  const remove = useCellsStore((state) => state.remove);
  const messagesKey = useAuiState((s) => s.thread.messages.map((m) => `${m.id}:${m.role}`).join("|"));
  const messages: ThreadMessage[] = messagesKey
    ? messagesKey.split("|").map((entry) => {
        const [id, role] = entry.split(":");
        return { id, role };
      })
    : [];

  const move = (dir: -1 | 1) => void reorder(projectId, moveBlock(messages, blocks, block.id, dir)).catch(() => undefined);
  const onDashboard = block.layout?.visible ?? false;
  const toggleDashboard = () => {
    const order = Math.max(-1, ...blocks.map((entry) => entry.layout?.order ?? -1)) + 1;
    void setLayout(
      projectId,
      block.id,
      onDashboard
        ? { ...(block.layout ?? { w: defaultDashboardWidth(block.type), order }), visible: false }
        : { w: block.layout?.w ?? defaultDashboardWidth(block.type), order: block.layout?.order ?? order, visible: true },
    );
  };

  const iconButton =
    "grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-40";

  return (
    <CellShell kind="sql" gutter={gutter}>
      <div className="flex items-center gap-1.5 border-b border-border/70 px-3 py-1.5">
        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
          {BLOCK_TYPE_LABELS[block.type]}
        </span>
        {block.type === "sql" || block.type === "input" ? <NameChip projectId={projectId} block={block} /> : null}
        {titlePlaceholder ? (
          <input
            value={block.title}
            onChange={(event) => edit(projectId, block.id, { title: event.target.value })}
            placeholder={titlePlaceholder}
            aria-label="Título do bloco"
            maxLength={160}
            className="min-w-0 flex-1 bg-transparent text-xs font-medium text-foreground outline-none placeholder:text-muted-foreground/60"
          />
        ) : (
          <span className="flex-1" />
        )}
        {headerExtra}
        <div className="flex items-center opacity-60 transition-opacity group-focus-within/cell:opacity-100 group-hover/cell:opacity-100">
          <button
            type="button"
            className={cn(iconButton, onDashboard && "text-primary")}
            aria-pressed={onDashboard}
            aria-label={onDashboard ? "Tirar do dashboard" : "Mostrar no dashboard"}
            title={onDashboard ? "No dashboard da página (clique para tirar)" : "Mostrar no dashboard da página"}
            onClick={toggleDashboard}
          >
            <LayoutDashboard className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            className={iconButton}
            aria-label="Mover para cima"
            disabled={!canMove(messages, blocks, block.id, -1)}
            onClick={() => move(-1)}
          >
            <ArrowUp className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            className={iconButton}
            aria-label="Mover para baixo"
            disabled={!canMove(messages, blocks, block.id, 1)}
            onClick={() => move(1)}
          >
            <ArrowDown className="size-3.5" aria-hidden />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Mais ações do bloco" className={iconButton}>
              <MoreHorizontal className="size-3.5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={toggleDashboard}>
                <LayoutDashboard className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                {onDashboard ? "Tirar do dashboard" : "Mostrar no dashboard"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => void remove(projectId, block.id)}
                className="text-destructive data-highlighted:text-destructive"
              >
                <Trash2 className="size-3.5 shrink-0" aria-hidden />
                Excluir bloco
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {children}
    </CellShell>
  );
};
