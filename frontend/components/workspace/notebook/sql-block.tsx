"use client";

import { Loader2, Play, Sparkles, WandSparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { format as formatSql } from "sql-formatter";
import type { NotebookBlock } from "@shared/domain/cells";
import { CodeEditor, type EditorHandle } from "@/components/fontes/sql/code-editor";
import { Button } from "@/components/ui/button";
import { useCellsStore } from "@/lib/cells/store";
import { cn } from "@/lib/utils";
import { BlockFrame } from "./block-frame";
import { CellGutter } from "./cell-shell";
import { CellOutput } from "./cell-output";
import { useActiveDataset } from "./use-active-dataset";

const normalize = (sql: string) => sql.replace(/;\s*$/, "").replace(/\s+/g, " ").trim();
const NOOP = () => undefined;

type Suggestion = { sql: string; mode: "editar" | "corrigir" };

/** SQL sugerido pela IA: o usuário vê antes e decide aplicar (nada muda sozinho). */
const AiSuggestion = ({
  suggestion,
  onApply,
  onDiscard,
}: {
  suggestion: Suggestion;
  onApply: (run: boolean) => void;
  onDiscard: () => void;
}) => (
  <div className="border-t border-primary/20 bg-primary/[0.04] px-3 py-2.5">
    <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-primary">
      <Sparkles className="size-3" aria-hidden />
      {suggestion.mode === "corrigir" ? "Correção sugerida" : "SQL sugerido"}
    </p>
    <pre className="max-h-48 overflow-auto rounded-lg border border-border/70 bg-background p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-foreground">
      {suggestion.sql}
    </pre>
    <div className="mt-2 flex flex-wrap gap-1.5">
      <Button size="xs" onClick={() => onApply(true)}>
        <Play className="size-3 fill-current" aria-hidden />
        Aplicar e executar
      </Button>
      <Button size="xs" variant="outline" onClick={() => onApply(false)}>
        Só aplicar
      </Button>
      <Button size="xs" variant="ghost" onClick={onDiscard}>
        Descartar
      </Button>
    </div>
  </div>
);

/** Bloco SQL: editor, ▶ executar (Ctrl+Enter), IA do bloco e a saída logo abaixo. */
export const SqlBlock = ({ projectId, block }: { projectId: string; block: NotebookBlock }) => {
  const source = useActiveDataset(projectId);
  const edit = useCellsStore((state) => state.edit);
  const run = useCellsStore((state) => state.run);
  const askAi = useCellsStore((state) => state.askAi);
  const running = useCellsStore((state) => state.running[block.id] ?? false);
  const error = useCellsStore((state) => state.errors[block.id]);
  const focusId = useCellsStore((state) => state.focusId);
  const clearFocus = useCellsStore((state) => state.clearFocus);
  const handle = useRef<EditorHandle | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);

  useEffect(() => {
    if (focusId !== block.id) return;
    handle.current?.focus();
    clearFocus();
  }, [focusId, block.id, clearFocus]);

  const execute = () => void run(projectId, block.id);
  const stale = block.result !== null && block.ranSql !== null && normalize(block.ranSql) !== normalize(block.sql);
  const formatDocument = () => {
    try {
      edit(projectId, block.id, {
        sql: formatSql(block.sql, { language: "postgresql", keywordCase: "upper", tabWidth: 2, paramTypes: { custom: [{ regex: String.raw`\{\{\s*[a-z_][a-z0-9_]*\s*\}\}` }] } }),
      });
    } catch {
      // SQL incompleto: o formatador desiste e o texto fica como está
    }
  };

  const ask = (mode: "editar" | "corrigir") => {
    setAiBusy(true);
    setAiError(null);
    askAi(projectId, block.id, { mode, instruction, error })
      .then((sql) => {
        setSuggestion({ sql, mode });
        setAiOpen(false);
        setInstruction("");
      })
      .catch((err: Error) => setAiError(err.message))
      .finally(() => setAiBusy(false));
  };

  const apply = (andRun: boolean) => {
    if (!suggestion) return;
    edit(projectId, block.id, { sql: suggestion.sql });
    setSuggestion(null);
    if (andRun) execute();
  };

  return (
    <BlockFrame
      projectId={projectId}
      block={block}
      titlePlaceholder="Sem título"
      gutter={
        <CellGutter
          label={running ? "[*]" : `[${block.runNumber ?? " "}]`}
          action={
            <button
              type="button"
              onClick={execute}
              disabled={running || !source || !block.sql.trim()}
              aria-label="Executar bloco (Ctrl+Enter)"
              title={source ? "Executar (Ctrl+Enter)" : "Escolha um dataset em Fontes para executar"}
              className="grid size-7 place-items-center rounded-full border border-border bg-background text-foreground outline-none transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50"
            >
              {running ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : (
                <Play className="size-3.5 translate-x-px fill-current" aria-hidden />
              )}
            </button>
          }
        />
      }
      headerExtra={
        <>
          {stale && !running ? (
            <span className="hidden shrink-0 text-[10px] text-muted-foreground sm:inline" title="O resultado abaixo é da versão anterior">
              editado · execute de novo
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setAiOpen((value) => !value)}
            aria-expanded={aiOpen}
            disabled={!source}
            title={source ? "Editar com IA" : "Escolha um dataset para usar a IA"}
            className={cn(
              "flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-40",
              aiOpen ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Sparkles className="size-3" aria-hidden />
            IA
          </button>
          <button
            type="button"
            onClick={formatDocument}
            title="Formatar SQL (Ctrl+Shift+F)"
            aria-label="Formatar SQL"
            className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <WandSparkles className="size-3.5" aria-hidden />
          </button>
        </>
      }
    >
      {aiOpen ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (instruction.trim() && !aiBusy) ask("editar");
          }}
          className="flex items-center gap-2 border-b border-primary/20 bg-primary/[0.04] px-3 py-2"
        >
          <Sparkles className="size-3.5 shrink-0 text-primary" aria-hidden />
          <input
            autoFocus
            value={instruction}
            onChange={(event) => setInstruction(event.target.value)}
            placeholder={block.sql.trim() ? "O que mudar? Ex.: agrupe por mês e ordene" : "O que consultar? Ex.: casos por município"}
            aria-label="Pedido para a IA"
            className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/70"
          />
          <Button type="submit" size="xs" disabled={aiBusy || !instruction.trim()}>
            {aiBusy ? <Loader2 className="size-3 animate-spin" aria-hidden /> : null}
            Gerar SQL
          </Button>
          <button
            type="button"
            onClick={() => setAiOpen(false)}
            aria-label="Fechar IA"
            className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-muted"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </form>
      ) : null}
      {aiError ? <p className="border-b border-border/70 px-3 py-1.5 text-[11px] text-destructive">{aiError}</p> : null}

      <div className="text-[13px] [&_.cm-content]:min-h-14 [&_.cm-editor]:!h-auto [&_.cm-scroller]:max-h-72">
        <CodeEditor
          docKey={block.id}
          value={block.sql}
          source={source}
          onChange={(sql) => edit(projectId, block.id, { sql })}
          onRun={execute}
          onFormat={formatDocument}
          onCursor={NOOP}
          handleRef={handle}
        />
      </div>

      {suggestion ? (
        <AiSuggestion suggestion={suggestion} onApply={apply} onDiscard={() => setSuggestion(null)} />
      ) : null}

      {error || block.result ? (
        <div className={cn("border-t border-border/70 px-3 py-2.5", running && "opacity-60")}>
          {error ? (
            <div className="flex flex-wrap items-start gap-2 rounded-md bg-destructive/10 px-2.5 py-2">
              <p role="alert" className="min-w-0 flex-1 font-mono text-[11px] text-destructive">
                {error}
              </p>
              {source && block.sql.trim() ? (
                <Button size="xs" variant="outline" onClick={() => ask("corrigir")} disabled={aiBusy}>
                  {aiBusy ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <Sparkles className="size-3" aria-hidden />}
                  Corrigir com IA
                </Button>
              ) : null}
            </div>
          ) : null}
          {block.result && !error ? <CellOutput result={block.result} title={block.title || block.name} /> : null}
        </div>
      ) : null}
    </BlockFrame>
  );
};
