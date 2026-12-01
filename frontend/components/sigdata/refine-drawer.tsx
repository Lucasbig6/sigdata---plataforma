"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { AnalyticResult } from "@/lib/domain/sources";
import { WIDGET_KIND_LABELS, type WidgetKind } from "@/lib/panel/store";
import { useRefineState } from "@/lib/refine-state";
import { checkResultFor, fetchResult, widgetDataFromResult } from "@/lib/results/client";
import { cn } from "@/lib/utils";
import { WIDGET_KINDS, isChartKind } from "@shared/panel";
import { ResultProvenance } from "./result-provenance";
import { WidgetView } from "./widget-view";

/** O que o usuário ajusta no cartão: a consulta não muda, só como ela é mostrada. */
export type RefineSpec = { title: string; kind: WidgetKind; x?: string; y?: string; splitBy?: string };

const fieldCls =
  "w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="flex flex-col gap-1">
    <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</span>
    {children}
  </label>
);

const RefineBody = ({
  resultId,
  initial,
  onApply,
  onClose,
}: {
  resultId?: string;
  initial: RefineSpec;
  onApply: (spec: RefineSpec) => Promise<string | null> | string | null;
  onClose: () => void;
}) => {
  const [title, setTitle] = useState(initial.title);
  const [kind, setKind] = useState<WidgetKind>(initial.kind);
  const [x, setX] = useState(initial.x ?? "");
  const [y, setY] = useState(initial.y ?? "");
  const [splitBy, setSplitBy] = useState(initial.splitBy ?? "");
  const [result, setResult] = useState<AnalyticResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resultId) return;
    let cancelled = false;
    fetchResult(resultId)
      .then((res) => !cancelled && setResult(res))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [resultId]);

  const canRebind = Boolean(resultId);
  const isChart = isChartKind(kind);

  // prévia ao vivo: refaz os dados a cada ajuste, sem consultar o banco de novo
  const preview = useMemo(() => {
    if (!result) return { data: null, problem: null as string | null };
    const cols = { x: x || undefined, y: y || undefined, splitBy: splitBy || undefined };
    const problem = checkResultFor(result, kind, cols);
    return { data: problem ? null : widgetDataFromResult(result, kind, cols), problem };
  }, [result, kind, x, y, splitBy]);

  const apply = async () => {
    setBusy(true);
    setError(null);
    const message = await onApply({
      title: title.trim(),
      kind,
      x: x || undefined,
      y: y || undefined,
      splitBy: splitBy || undefined,
    });
    setBusy(false);
    if (message) setError(message);
    else onClose();
  };

  const allowedKind = (option: WidgetKind) =>
    canRebind || option === initial.kind || (isChartKind(option) && isChartKind(initial.kind));

  return (
    <>
      <SheetHeader className="border-b border-border">
        <SheetTitle>Refinar</SheetTitle>
        <SheetDescription>Ajuste como o resultado é mostrado. A consulta não muda.</SheetDescription>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4">
        {preview.data ? (
          <div className="rounded-lg border border-border bg-card p-2" aria-label="Prévia">
            <WidgetView kind={kind} data={preview.data} />
          </div>
        ) : preview.problem ? (
          <p className="rounded-lg border border-border bg-muted/30 p-2.5 text-xs text-muted-foreground">
            Não dá para desenhar assim: {preview.problem}
          </p>
        ) : null}

        <Field label="Título">
          <input className={fieldCls} value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>

        <div>
          <span className="mb-1 block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Tipo</span>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Tipo de visualização">
            {WIDGET_KINDS.map((option) => (
              <button
                key={option}
                type="button"
                disabled={!allowedKind(option)}
                aria-pressed={kind === option}
                onClick={() => setKind(option)}
                className={cn(
                  "h-9 rounded-md border px-1 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-40",
                  kind === option
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {WIDGET_KIND_LABELS[option]}
              </button>
            ))}
          </div>
        </div>

        {canRebind && result && (isChart || kind === "kpi") ? (
          <>
            {isChart ? (
              <Field label="Eixo (categoria)">
                <select className={fieldCls} value={x} onChange={(event) => setX(event.target.value)}>
                  <option value="">Automático</option>
                  {result.columns.map((column) => (
                    <option key={column.name} value={column.name}>
                      {column.name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label="Valores">
              <select className={fieldCls} value={y} onChange={(event) => setY(event.target.value)}>
                <option value="">Automático</option>
                {result.columns
                  .filter((column) => column.kind === "numero" && column.name !== x)
                  .map((column) => (
                    <option key={column.name} value={column.name}>
                      {column.name}
                    </option>
                  ))}
              </select>
            </Field>
            {isChart ? (
              <Field label="Legenda (opcional)">
                <select className={fieldCls} value={splitBy} onChange={(event) => setSplitBy(event.target.value)}>
                  <option value="">Sem divisão</option>
                  {result.columns
                    .filter((column) => column.name !== x && column.name !== y)
                    .map((column) => (
                      <option key={column.name} value={column.name}>
                        {column.name}
                      </option>
                    ))}
                </select>
              </Field>
            ) : null}
          </>
        ) : null}

        {!canRebind ? (
          <p className="text-xs leading-snug text-muted-foreground">
            Sem consulta de origem: só o título e o tipo de gráfico podem mudar.
          </p>
        ) : null}

        {result ? <ResultProvenance result={result} defaultOpen={false} /> : null}
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </div>

      <SheetFooter className="flex-row justify-end border-t border-border">
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          Cancelar
        </Button>
        <Button onClick={apply} disabled={busy || !title.trim() || Boolean(preview.problem)}>
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
          Aplicar e voltar ao cartão
        </Button>
      </SheetFooter>
    </>
  );
};

/**
 * Gaveta "Refinar": abre ao lado do cartão e fecha no mesmo lugar. Troca tipo,
 * eixo, valores e legenda com prévia ao vivo, sem mudar de tela nem consultar de novo.
 */
export const RefineDrawer = ({
  open,
  onOpenChange,
  resultId,
  initial,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resultId?: string;
  initial: RefineSpec;
  onApply: (spec: RefineSpec) => Promise<string | null> | string | null;
}) => {
  // o corpo só nasce na primeira abertura (não consulta nada antes) e recomeça a cada abertura;
  // fica montado durante a animação de saída para a gaveta não piscar em branco
  const [session, setSession] = useState(0);
  const setRefining = useRefineState((state) => state.setOpen);
  useEffect(() => {
    if (open) setSession((value) => value + 1);
    setRefining(open);
    return () => setRefining(false);
  }, [open, setRefining]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-md">
        {session > 0 ? (
          <RefineBody
            key={session}
            resultId={resultId}
            initial={initial}
            onApply={onApply}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
};
