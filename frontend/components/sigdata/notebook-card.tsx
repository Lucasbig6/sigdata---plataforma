"use client";

import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Notebook } from "@/lib/notebooks/store";

const COVER_GRADIENTS = [
  "linear-gradient(120deg, #0e3a5f, #17806f)",
  "linear-gradient(120deg, #33475b, #7fb2e5)",
  "linear-gradient(120deg, #1e3a5f, #5b21b6)",
  "linear-gradient(120deg, #14532d, #17806f)",
  "linear-gradient(120deg, #0c4a6e, #0e7490)",
  "linear-gradient(120deg, #27272a, #52525b)",
];

const formatDate = (timestamp: number): string =>
  new Date(timestamp).toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" });

const formatSources = (count: number): string => (count === 1 ? "1 fonte" : `${count} fontes`);

/** Projeto na tela inicial: capa simples, nome e quando foi atualizado. */
export const NotebookCard = ({
  notebook,
  onRename,
  onDelete,
}: {
  notebook: Notebook;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [draft, setDraft] = useState(notebook.title);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const submitRename = () => {
    onRename(notebook.id, draft);
    setRenameOpen(false);
  };

  const handleDelete = () => {
    setMenuOpen(false);
    if (window.confirm(`Excluir o projeto "${notebook.title}"? Esta ação não pode ser desfeita.`)) onDelete(notebook.id);
  };

  return (
    <article className="relative overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-md">
      <Link
        href={`/workspace?notebook=${notebook.id}`}
        className="flex flex-col outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <div className="h-24" style={{ backgroundImage: COVER_GRADIENTS[notebook.coverIndex % COVER_GRADIENTS.length] }} aria-hidden />
        <div className="flex flex-col gap-1 p-4 pr-12">
          <h2 className="line-clamp-2 text-base font-semibold text-foreground">{notebook.title}</h2>
          <p className="text-xs text-muted-foreground">
            {formatSources(notebook.sourceCount)} · atualizado em {formatDate(notebook.updatedAt)}
          </p>
        </div>
      </Link>

      <div ref={menuRef} className="absolute top-2.5 right-2.5 z-10">
        <button
          type="button"
          aria-label="Opções do projeto"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className="grid size-7 place-items-center rounded-lg bg-black/25 text-white outline-none transition-colors hover:bg-black/40 focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <MoreVertical className="size-4" aria-hidden />
        </button>
        {menuOpen ? (
          <div role="menu" className="absolute top-9 right-0 w-40 overflow-hidden rounded-lg border border-border bg-popover py-1 text-popover-foreground shadow-md">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setDraft(notebook.title);
                setRenameOpen(true);
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs hover:bg-muted"
            >
              <Pencil className="size-3.5" aria-hidden />
              Renomear
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={handleDelete}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-3.5" aria-hidden />
              Excluir
            </button>
          </div>
        ) : null}
      </div>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Renomear projeto</DialogTitle>
          </DialogHeader>
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") submitRename();
            }}
            placeholder="Título do projeto"
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={submitRename}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
};
