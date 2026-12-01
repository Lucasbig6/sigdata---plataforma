"use client";

import { useAISDKChat } from "@assistant-ui/ai-sdk";
import { Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { usePanelStore } from "@/lib/panel/store";
import { usePageMode } from "./page-mode";

const textOf = (parts: { type: string; text?: string }[]) =>
  parts
    .filter((part) => part.type === "text" && part.text)
    .map((part) => part.text)
    .join(" ")
    .trim();

/** Barra lateral do projeto: as perguntas feitas aqui e o atalho para o relatório. */
export const QuestionsRail = () => {
  const chat = useAISDKChat();
  const projectId = useSearchParams().get("notebook");
  const { setMode } = usePageMode();
  const savedCount = usePanelStore((state) => (projectId ? (state.widgetsByNotebook[projectId]?.length ?? 0) : 0));

  const questions = useMemo(
    () =>
      (chat?.messages ?? [])
        .filter((message) => message.role === "user")
        .map((message) => textOf(message.parts as { type: string; text?: string }[]))
        .filter(Boolean),
    [chat?.messages],
  );

  // as perguntas são as mensagens do usuário, na ordem em que aparecem na página
  const goToQuestion = (index: number) => {
    setMode("notebook");
    window.setTimeout(() => {
      document.querySelectorAll('[data-role="user"]')[index]?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const newQuestion = () => {
    setMode("notebook");
    window.setTimeout(() => {
      const input = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Campo de mensagem"]');
      input?.scrollIntoView({ block: "end" });
      input?.focus();
    }, 60);
  };

  return (
    <aside aria-label="Perguntas do projeto" className="hidden w-64 shrink-0 flex-col gap-2 border-r border-border bg-card p-4 lg:flex">
      <button
        type="button"
        onClick={newQuestion}
        className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Plus className="size-4" aria-hidden />
        Nova pergunta
      </button>

      <p className="pt-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Perguntas</p>
      {questions.length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">As perguntas que você fizer aparecem aqui.</p>
      ) : (
        <ol className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
          {questions.map((question, index) => (
            <li key={index}>
              <button
                type="button"
                onClick={() => goToQuestion(index)}
                title={question}
                className="w-full rounded-lg px-2.5 py-2 text-start text-sm leading-snug text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <span className="line-clamp-2">{question}</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-auto flex flex-col gap-0.5 rounded-lg border border-border p-3 text-sm">
        <span className="font-semibold text-foreground">
          {savedCount === 1 ? "1 cartão salvo" : `${savedCount} cartões salvos`}
        </span>
        <button
          type="button"
          onClick={() => setMode("dashboard")}
          className="w-fit text-start font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          Abrir relatório →
        </button>
      </div>
    </aside>
  );
};
