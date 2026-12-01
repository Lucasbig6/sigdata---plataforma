"use client";

import { useAISDKChat } from "@assistant-ui/ai-sdk";
import { Check } from "lucide-react";
import { Fragment } from "react";
import { useRefineState } from "@/lib/refine-state";
import { cn } from "@/lib/utils";
import { usePageMode } from "./page-mode";

type StepId = "perguntar" | "resposta" | "refinar" | "relatorio";

const STEPS: { id: StepId; label: string }[] = [
  { id: "perguntar", label: "Perguntar" },
  { id: "resposta", label: "Resposta" },
  { id: "refinar", label: "Refinar" },
  { id: "relatorio", label: "Relatório" },
];

/**
 * Onde o usuário está no caminho Perguntar → Resposta → Refinar → Relatório. Os
 * passos já feitos levam de volta ao modo certo; "Refinar" só acende com a gaveta aberta.
 */
export const StepBar = () => {
  const chat = useAISDKChat();
  const { mode, setMode } = usePageMode();
  const refining = useRefineState((state) => state.open);
  const answered = (chat?.messages ?? []).some((message) => message.role === "assistant");

  const current: StepId =
    mode === "dashboard" ? "relatorio" : refining ? "refinar" : answered ? "resposta" : "perguntar";
  const currentIndex = STEPS.findIndex((step) => step.id === current);

  const go = (id: StepId) => {
    if (id === "relatorio") setMode("dashboard");
    else if (id === "perguntar" || id === "resposta") setMode("notebook");
  };

  return (
    <nav aria-label="Passos da análise" className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-4 py-2 text-xs">
      {STEPS.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        const clickable = step.id !== "refinar" && !active;
        const content = (
          <>
            <span
              className={cn(
                "grid size-5 place-items-center rounded-full border text-[11px] font-semibold",
                done && "border-primary bg-primary text-primary-foreground",
                active && "border-primary bg-primary/10 text-primary",
                !done && !active && "border-border text-muted-foreground",
              )}
            >
              {done ? <Check className="size-3" aria-hidden /> : index + 1}
            </span>
            {step.label}
          </>
        );
        return (
          <Fragment key={step.id}>
            {index > 0 ? <span className="text-muted-foreground/60" aria-hidden>→</span> : null}
            {clickable ? (
              <button
                type="button"
                onClick={() => go(step.id)}
                className="flex items-center gap-1.5 rounded-md font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {content}
              </button>
            ) : (
              <span
                aria-current={active ? "step" : undefined}
                className={cn("flex items-center gap-1.5 font-medium", active ? "text-foreground" : "text-muted-foreground")}
              >
                {content}
              </span>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
};
