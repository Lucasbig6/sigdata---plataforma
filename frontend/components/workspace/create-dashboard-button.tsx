"use client";

import { LayoutDashboard, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { draftFromWidget, liveFromResult } from "@/lib/dashboards/from-workspace";
import { useDashboardsStore } from "@/lib/dashboards/store";
import { useNotebooksStore } from "@/lib/notebooks/store";
import { usePanelStore } from "@/lib/panel/store";
import { fetchResult } from "@/lib/results/client";

/**
 * Leva os cartões do relatório para um dashboard do editor, que tem link público
 * para compartilhar. Os cartões vindos de consulta viram elementos ao vivo.
 */
export const CreateDashboardButton = ({ notebookId }: { notebookId: string }) => {
  const widgets = usePanelStore((state) => state.widgetsByNotebook[notebookId]) ?? [];
  const notebookTitle = useNotebooksStore((state) => state.notebooks.find((entry) => entry.id === notebookId)?.title);
  const renameDashboard = useDashboardsStore((state) => state.rename);
  const openDashboard = useDashboardsStore((state) => state.openDashboard);
  const createDashboard = useDashboardsStore((state) => state.createDashboard);
  const beginTransaction = useDashboardsStore((state) => state.beginTransaction);
  const addElement = useDashboardsStore((state) => state.addElement);
  const endTransaction = useDashboardsStore((state) => state.endTransaction);
  const saveDashboard = useDashboardsStore((state) => state.save);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);

  const create = async () => {
    setBusy(true);
    setNote(null);
    try {
      const title = notebookTitle?.trim() || "Dashboard do projeto";
      const drafts = await Promise.all(
        widgets.map(async (widget) => {
          const live = widget.resultId ? await fetchResult(widget.resultId).then(liveFromResult, () => null) : null;
          return { widget, draft: draftFromWidget(widget, live, title) };
        }),
      );

      const id = createDashboard();
      openDashboard(id);
      beginTransaction("panel-import");
      renameDashboard(title);
      for (const { widget, draft } of drafts) {
        if (draft) addElement(draft.item, { x: widget.x, y: widget.y }, draft.props);
      }
      endTransaction();
      await saveDashboard();
      const { saveError } = useDashboardsStore.getState();
      setNote(
        saveError
          ? { text: `Não foi possível salvar o dashboard: ${saveError}`, ok: false }
          : { text: `Dashboard "${title}" salvo.`, ok: true },
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {note ? (
        <span className={note.ok ? "text-xs text-muted-foreground" : "text-xs text-destructive"}>
          {note.text}{" "}
          {note.ok ? (
            <Link href="/dashboards" className="font-medium text-primary hover:underline">
              Abrir dashboards
            </Link>
          ) : null}
        </span>
      ) : null}
      <Button size="sm" variant="outline" onClick={() => void create()} disabled={busy || widgets.length === 0}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <LayoutDashboard aria-hidden />}
        Criar dashboard para compartilhar
      </Button>
    </div>
  );
};
