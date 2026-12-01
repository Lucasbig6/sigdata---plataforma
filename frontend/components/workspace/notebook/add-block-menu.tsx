"use client";

import { BarChart3, Code2, ListFilter, Plus, Type } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState, type ComponentType } from "react";
import type { BlockType } from "@shared/domain/cells";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCellsStore } from "@/lib/cells/store";
import { cn } from "@/lib/utils";

const OPTIONS: { type: BlockType; label: string; hint: string; icon: ComponentType<{ className?: string }> }[] = [
  { type: "sql", label: "SQL", hint: "Consulta no dataset ativo", icon: Code2 },
  { type: "visualizacao", label: "Visualização", hint: "Gráfico sem código de um bloco SQL", icon: BarChart3 },
  { type: "input", label: "Filtro", hint: "Lista, data ou texto usado como {{nome}}", icon: ListFilter },
  { type: "texto", label: "Texto", hint: "Markdown para documentar", icon: Type },
];

/** "+" que insere um bloco num ponto do notebook (depois da mensagem `afterMessageId`). */
export const AddBlockMenu = ({
  afterMessageId,
  variant = "chip",
}: {
  afterMessageId: string | null;
  variant?: "chip" | "composer";
}) => {
  const projectId = useSearchParams().get("notebook");
  const add = useCellsStore((state) => state.add);
  const [error, setError] = useState<string | null>(null);

  const create = (type: BlockType) => {
    if (!projectId) return;
    setError(null);
    add(projectId, { type, afterMessageId }).catch((err: Error) => setError(err.message));
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={!projectId}
          title={error ?? "Inserir bloco"}
          className={cn(
            "flex items-center gap-1 rounded-full font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-60",
            variant === "composer"
              ? "h-7 border border-border px-2.5 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground"
              : "h-6 border border-border bg-background px-2 text-[11px] text-muted-foreground shadow-xs hover:border-primary/40 hover:text-foreground",
            error && "border-destructive/50 text-destructive",
          )}
        >
          <Plus className={variant === "composer" ? "size-3.5" : "size-3"} aria-hidden />
          Bloco
        </DropdownMenuTrigger>
        <DropdownMenuContent align={variant === "composer" ? "start" : "center"} className="w-64">
          {OPTIONS.map((option) => (
            <DropdownMenuItem key={option.type} onClick={() => create(option.type)} className="items-start gap-2.5 py-2">
              <option.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0">
                <span className="block text-sm text-foreground">{option.label}</span>
                <span className="block text-[11px] text-muted-foreground">{option.hint}</span>
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {error ? (
        <span role="alert" className="text-[11px] text-destructive">
          {error}
        </span>
      ) : null}
    </>
  );
};
