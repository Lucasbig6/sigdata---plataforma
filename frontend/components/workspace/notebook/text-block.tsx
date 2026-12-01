"use client";

import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { NotebookBlock } from "@shared/domain/cells";
import { Textarea } from "@/components/ui/textarea";
import { useCellsStore } from "@/lib/cells/store";
import { BlockFrame } from "./block-frame";

/** Markdown renderizado com a tipografia do app (sem plugin de tipografia). */
export const MarkdownView = ({ markdown }: { markdown: string }) => (
  <div className="space-y-2 text-sm leading-relaxed text-foreground [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[12px] [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_table]:w-full [&_table]:text-xs [&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-border [&_th]:px-2 [&_th]:py-1 [&_ul]:list-disc">
    <Markdown remarkPlugins={[remarkGfm]}>{markdown}</Markdown>
  </div>
);

/** Bloco de texto: Markdown que documenta a análise. Clique para editar. */
export const TextBlock = ({ projectId, block }: { projectId: string; block: NotebookBlock }) => {
  const edit = useCellsStore((state) => state.edit);
  const focusId = useCellsStore((state) => state.focusId);
  const clearFocus = useCellsStore((state) => state.clearFocus);
  const markdown = block.config.markdown ?? "";
  const [editing, setEditing] = useState(!markdown);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (focusId !== block.id) return;
    setEditing(true);
    requestAnimationFrame(() => area.current?.focus());
    clearFocus();
  }, [focusId, block.id, clearFocus]);

  return (
    <BlockFrame projectId={projectId} block={block}>
      {editing ? (
        <Textarea
          ref={area}
          value={markdown}
          onChange={(event) => edit(projectId, block.id, { config: { markdown: event.target.value } })}
          onBlur={() => markdown.trim() && setEditing(false)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && markdown.trim()) setEditing(false);
          }}
          placeholder="Escreva em Markdown: # título, **negrito**, - listas, [links](https://…)"
          aria-label="Texto do bloco (Markdown)"
          className="min-h-24 resize-y rounded-none border-0 bg-transparent px-3 py-2.5 font-mono text-[13px] shadow-none focus-visible:ring-0"
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          title="Clique para editar"
          className="block w-full px-4 py-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <MarkdownView markdown={markdown} />
        </button>
      )}
    </BlockFrame>
  );
};
