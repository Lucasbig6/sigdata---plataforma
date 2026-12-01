"use client";

import { useAuiState } from "@assistant-ui/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import type { NotebookBlock } from "@shared/domain/cells";
import { useCellsStore } from "@/lib/cells/store";
import { AddBlockMenu } from "./add-block-menu";
import { BlockView } from "./block-view";

const EMPTY: NotebookBlock[] = [];

export const useProjectBlocks = () => {
  const projectId = useSearchParams().get("notebook");
  const load = useCellsStore((state) => state.load);
  const blocks = useCellsStore((state) => (projectId ? state.cellsByProject[projectId] : undefined)) ?? EMPTY;
  useEffect(() => {
    if (projectId) void load(projectId);
  }, [projectId, load]);
  return { projectId, blocks };
};

const byPosition = (a: NotebookBlock, b: NotebookBlock) =>
  a.position - b.position || a.createdAt.localeCompare(b.createdAt);

/** Blocos que ficam depois de uma mensagem, + o divisor "+ Bloco" para inserir outro ali. */
export const CellsAfterMessage = ({ messageId }: { messageId: string | null }) => {
  const { projectId, blocks } = useProjectBlocks();
  const here = useMemo(
    () => blocks.filter((block) => block.afterMessageId === messageId).sort(byPosition),
    [blocks, messageId],
  );
  const running = useAuiState((s) => s.thread.isRunning);
  const isAssistant = useAuiState((s) =>
    messageId === null ? false : s.thread.messages.find((m) => m.id === messageId)?.role === "assistant",
  );
  if (!projectId) return null;

  return (
    <div className="flex flex-col gap-3">
      {here.map((block) => (
        <BlockView key={block.id} projectId={projectId} block={block} />
      ))}
      {isAssistant && !running ? (
        <div className="group/insert relative ms-[3.25rem] flex h-4 items-center">
          <span className="h-px flex-1 bg-transparent transition-colors group-hover/insert:bg-border" aria-hidden />
          <span className="absolute left-1/2 -translate-x-1/2 opacity-0 transition-opacity group-hover/insert:opacity-100 focus-within:opacity-100 has-[[data-popup-open]]:opacity-100">
            <AddBlockMenu afterMessageId={messageId} />
          </span>
        </div>
      ) : null}
    </div>
  );
};

/**
 * Blocos cuja mensagem de referência sumiu (resposta regenerada, edição da
 * pergunta): continuam no fim do notebook em vez de desaparecer.
 */
export const OrphanCells = () => {
  const { projectId, blocks } = useProjectBlocks();
  const messageIds = useAuiState((s) => s.thread.messages.map((message) => message.id).join("|"));
  const orphans = useMemo(() => {
    const known = new Set(messageIds.split("|"));
    return blocks.filter((block) => block.afterMessageId !== null && !known.has(block.afterMessageId)).sort(byPosition);
  }, [blocks, messageIds]);
  if (!projectId || orphans.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {orphans.map((block) => (
        <BlockView key={block.id} projectId={projectId} block={block} />
      ))}
    </div>
  );
};

/** "+ Bloco" do rodapé: o bloco entra no fim do notebook. */
export const ComposerBlockButton = () => {
  const lastId = useAuiState((s) => s.thread.messages.at(-1)?.id ?? null);
  return <AddBlockMenu afterMessageId={lastId} variant="composer" />;
};
