"use client";

import { BookOpen, Plus, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useSession } from "@/lib/auth-client";
import { useDatasetsStore } from "@/lib/datasets/store";
import { isWorkspaceSource } from "@/lib/domain/sources";
import { useNotebooksStore } from "@/lib/notebooks/store";
import { AppHeader, DadosTab, HeaderTab } from "./app-header";
import { NotebookCard } from "./notebook-card";

/** Tela inicial: uma pergunta rápida a um dataset e os projetos do usuário. */
export const NotebooksHome = () => {
  const router = useRouter();
  const { data: session } = useSession();
  const hydrated = useNotebooksStore((state) => state.hydrated);
  const hydrate = useNotebooksStore((state) => state.hydrate);
  const loadError = useNotebooksStore((state) => state.error);
  const notebooks = useNotebooksStore((state) => state.notebooks);
  const createNotebook = useNotebooksStore((state) => state.createNotebook);
  const renameNotebook = useNotebooksStore((state) => state.renameNotebook);
  const deleteNotebook = useNotebooksStore((state) => state.deleteNotebook);
  const setNotebookSource = useNotebooksStore((state) => state.setNotebookSource);
  const hydrateDatasets = useDatasetsStore((state) => state.hydrate);
  const datasets = useDatasetsStore((state) => state.datasets);

  const [query, setQuery] = useState("");
  const [question, setQuestion] = useState("");
  const [datasetId, setDatasetId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");

  useEffect(() => {
    hydrate();
    hydrateDatasets();
  }, [hydrate, hydrateDatasets]);

  const ready = datasets.filter(isWorkspaceSource);
  const chosenDataset = ready.find((dataset) => dataset.id === datasetId) ?? ready[0] ?? null;

  const items = useMemo(() => {
    const term = query.trim().toLowerCase();
    return notebooks
      .filter((notebook) => !term || notebook.title.toLowerCase().includes(term))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [notebooks, query]);

  const ask = () => {
    const text = question.trim();
    if (!text) return;
    const id = createNotebook();
    if (chosenDataset) setNotebookSource(id, chosenDataset.id);
    router.push(`/workspace?notebook=${id}&q=${encodeURIComponent(text)}`);
  };

  const openCreate = () => {
    setDraftTitle("");
    setCreateOpen(true);
  };

  const submitCreate = () => {
    createNotebook(draftTitle);
    setCreateOpen(false);
  };

  const firstName = session?.user.name?.trim().split(/\s+/)[0];

  return (
    <div className="min-h-dvh bg-background">
      <AppHeader
        tabs={
          <>
            <HeaderTab href="/" active>
              Projetos
            </HeaderTab>
            <DadosTab />
          </>
        }
        actions={
          <div className="relative hidden w-56 sm:block">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar projetos"
              aria-label="Buscar projetos"
              className="h-9 rounded-xl bg-muted/50 pr-3 pl-8 text-xs"
            />
          </div>
        }
      />

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-9">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-primary">{firstName ? `Olá, ${firstName}` : "Olá"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Pergunte algo a um dataset ou continue um projeto.</p>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            ask();
          }}
          aria-label="Pergunta rápida"
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/30 bg-card p-3 shadow-sm"
        >
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Pergunte aos seus dados…"
            aria-label="Pergunta"
            className="min-w-48 flex-1 bg-transparent px-2 text-base text-foreground outline-none placeholder:text-muted-foreground"
          />
          <select
            value={chosenDataset?.id ?? ""}
            onChange={(event) => setDatasetId(event.target.value)}
            aria-label="Dataset"
            disabled={ready.length === 0}
            className="h-9 max-w-56 rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            {ready.length === 0 ? <option value="">Sem dataset</option> : null}
            {ready.map((dataset) => (
              <option key={dataset.id} value={dataset.id}>
                {dataset.name}
              </option>
            ))}
          </select>
          <Button type="submit" disabled={!question.trim()}>
            Perguntar
          </Button>
        </form>

        <section aria-labelledby="projetos-titulo">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="projetos-titulo" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Seus projetos
            </h2>
            <Button size="sm" variant="outline" onClick={openCreate}>
              <Plus aria-hidden />
              Novo projeto
            </Button>
          </div>

          {!hydrated ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-44 animate-pulse rounded-2xl bg-muted/50" />
              ))}
            </div>
          ) : loadError ? (
            <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-destructive/40 px-6 py-16 text-center">
              <p className="text-sm font-medium text-foreground">Não foi possível carregar seus projetos</p>
              <p className="max-w-sm text-xs text-muted-foreground">{loadError}</p>
              <Button variant="outline" onClick={hydrate}>
                Tentar novamente
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-16 text-center">
              <span className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <BookOpen className="size-5" aria-hidden />
              </span>
              <p className="text-sm font-medium text-foreground">{query.trim() ? "Nenhum projeto encontrado" : "Nenhum projeto ainda"}</p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {query.trim() ? "Tente buscar por outro título." : "Faça uma pergunta acima para criar o primeiro projeto."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((notebook) => (
                <NotebookCard key={notebook.id} notebook={notebook} onRename={renameNotebook} onDelete={deleteNotebook} />
              ))}
              <button
                type="button"
                onClick={openCreate}
                className="flex min-h-44 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-border text-sm font-semibold text-primary outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <Plus className="size-6" aria-hidden />
                Novo projeto
                <span className="text-xs font-normal text-muted-foreground">Escolha um dataset para começar</span>
              </button>
            </div>
          )}
        </section>
      </main>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo projeto</DialogTitle>
          </DialogHeader>
          <Input
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") submitCreate();
            }}
            placeholder="Nome do projeto"
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={submitCreate} disabled={!draftTitle.trim()}>
              Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
