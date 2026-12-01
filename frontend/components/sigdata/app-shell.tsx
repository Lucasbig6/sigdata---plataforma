"use client";

import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { usePanelStore } from "@/lib/panel/store";
import { DatasetPicker } from "@/components/workspace/dataset-picker";
import { PageTabs } from "@/components/workspace/page-mode";
import { QuestionsRail } from "@/components/workspace/questions-rail";
import { StepBar } from "@/components/workspace/step-bar";
import { AppHeader, DadosTab } from "./app-header";
import { WorkspaceTitle } from "./workspace-title";

/** Moldura do projeto: cabeçalho, passos, perguntas à esquerda e a página no centro. */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const notebookId = useSearchParams().get("notebook");
  const loadPanel = usePanelStore((state) => state.load);

  // carrega os cartões salvos para o contador do relatório
  useEffect(() => {
    if (notebookId) void loadPanel(notebookId);
  }, [loadPanel, notebookId]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <AppHeader
        title={<WorkspaceTitle fallback="Projeto" />}
        tabs={
          <>
            <PageTabs />
            <DadosTab />
          </>
        }
        actions={<DatasetPicker />}
      />
      <StepBar />
      <div className="flex min-h-0 flex-1">
        <QuestionsRail />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{children}</div>
      </div>
    </div>
  );
};
