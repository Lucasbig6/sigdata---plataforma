"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { INPUT_KIND_LABELS, INPUT_KINDS, type InputKind, type NotebookBlock } from "@shared/domain/cells";
import { dependsOnVariable } from "@shared/domain/notebook-sql";
import { Input } from "@/components/ui/input";
import { useCellsStore } from "@/lib/cells/store";
import { BlockFrame } from "./block-frame";

const EMPTY: NotebookBlock[] = [];
const MAX_OPTIONS = 500;

const selectClass =
  "h-7 min-w-0 rounded-md border border-border bg-background px-1.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

/** Opções da lista: valores distintos de uma coluna de um bloco SQL, ou as fixas. */
const useOptions = (projectId: string, block: NotebookBlock) => {
  const blocks = useCellsStore((state) => state.cellsByProject[projectId]) ?? EMPTY;
  const from = blocks.find((entry) => entry.id === block.config.fromBlockId);
  return useMemo(() => {
    if (from?.result && block.config.column) {
      const column = block.config.column;
      const values = new Set<string>();
      for (const row of from.result.rows) {
        const value = row[column];
        if (value != null && value !== "") values.add(String(value));
        if (values.size >= MAX_OPTIONS) break;
      }
      return [...values].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
    }
    return block.config.options ?? [];
  }, [from, block.config.column, block.config.options]);
};

/** O controle do filtro (lista, data ou texto). Mudar o valor reexecuta o que depende dele. */
export const InputControl = ({ projectId, block }: { projectId: string; block: NotebookBlock }) => {
  const setInputValue = useCellsStore((state) => state.setInputValue);
  const blocks = useCellsStore((state) => state.cellsByProject[projectId]) ?? EMPTY;
  const running = useCellsStore((state) =>
    blocks.some((entry) => state.running[entry.id] && dependsOnVariable(entry, blocks, block.name)),
  );
  const options = useOptions(projectId, block);
  const value = block.config.value ?? "";
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const kind: InputKind = block.config.inputKind ?? "lista";
  const commit = (next: string) => {
    if (next !== value) void setInputValue(projectId, block.id, next);
  };
  const id = `filtro-${block.id}`;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {block.config.label || block.name}
        {running ? <Loader2 className="size-3 animate-spin" aria-label="Atualizando" /> : null}
      </label>
      {kind === "lista" ? (
        <select
          id={id}
          value={value}
          onChange={(event) => commit(event.target.value)}
          className="h-9 rounded-md border border-border bg-background px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <option value="">Todos</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : kind === "data" ? (
        <Input id={id} type="date" value={value} onChange={(event) => commit(event.target.value)} className="h-9" />
      ) : (
        <Input
          id={id}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => commit(draft)}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit(draft);
          }}
          placeholder="Digite e tecle Enter"
          className="h-9"
        />
      )}
    </div>
  );
};

/** Bloco de filtro: valor usado no SQL como {{nome}} (data app). */
export const InputBlock = ({ projectId, block }: { projectId: string; block: NotebookBlock }) => {
  const blocks = useCellsStore((state) => state.cellsByProject[projectId]) ?? EMPTY;
  const edit = useCellsStore((state) => state.edit);
  const set = (config: NotebookBlock["config"]) => edit(projectId, block.id, { config });
  const sqlBlocks = blocks.filter((entry) => entry.type === "sql");
  const from = sqlBlocks.find((entry) => entry.id === block.config.fromBlockId);
  const kind = block.config.inputKind ?? "lista";
  const optionsSource = block.config.fromBlockId ? "bloco" : "fixas";

  return (
    <BlockFrame projectId={projectId} block={block}>
      <div className="flex flex-wrap items-center gap-2 border-b border-border/70 px-3 py-2 text-[11px] text-muted-foreground">
        <label className="flex items-center gap-1">
          Rótulo
          <input
            value={block.config.label ?? ""}
            onChange={(event) => set({ label: event.target.value })}
            maxLength={120}
            className="h-7 w-32 rounded-md border border-border bg-background px-1.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </label>
        <label className="flex items-center gap-1">
          Tipo
          <select
            className={selectClass}
            value={kind}
            onChange={(event) => set({ inputKind: event.target.value as InputKind, value: "" })}
          >
            {INPUT_KINDS.map((entry) => (
              <option key={entry} value={entry}>
                {INPUT_KIND_LABELS[entry]}
              </option>
            ))}
          </select>
        </label>
        {kind === "lista" ? (
          <>
            <label className="flex items-center gap-1">
              Opções
              <select
                className={selectClass}
                value={optionsSource === "bloco" ? (block.config.fromBlockId ?? "") : ""}
                onChange={(event) => set({ fromBlockId: event.target.value || null, column: null })}
              >
                <option value="">fixas</option>
                {sqlBlocks.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    de {entry.name}
                  </option>
                ))}
              </select>
            </label>
            {optionsSource === "bloco" ? (
              <label className="flex items-center gap-1">
                Coluna
                <select
                  className={selectClass}
                  value={block.config.column ?? ""}
                  onChange={(event) => set({ column: event.target.value || null })}
                >
                  <option value="">—</option>
                  {(from?.result?.columns ?? []).map((column) => (
                    <option key={column.name} value={column.name}>
                      {column.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <input
                defaultValue={(block.config.options ?? []).join(", ")}
                onBlur={(event) =>
                  set({
                    options: event.target.value
                      .split(",")
                      .map((option) => option.trim())
                      .filter(Boolean)
                      .slice(0, MAX_OPTIONS),
                  })
                }
                placeholder="PI, MA, CE"
                aria-label="Opções fixas, separadas por vírgula"
                className="h-7 min-w-32 flex-1 rounded-md border border-border bg-background px-1.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              />
            )}
          </>
        ) : null}
      </div>
      <div className="flex flex-wrap items-end gap-4 px-3 py-2.5">
        <div className="w-full max-w-xs">
          <InputControl projectId={projectId} block={block} />
        </div>
        <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-muted-foreground">
          No SQL: <code className="rounded bg-muted px-1 font-mono text-foreground">{`WHERE coluna = {{${block.name}}}`}</code>.
          Para “Todos” valer, use{" "}
          <code className="rounded bg-muted px-1 font-mono text-foreground">{`({{${block.name}}} IS NULL OR coluna = {{${block.name}}})`}</code>.
        </p>
      </div>
    </BlockFrame>
  );
};
