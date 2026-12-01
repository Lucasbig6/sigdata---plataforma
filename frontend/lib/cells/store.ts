/**
 * Blocos do notebook de cada projeto (/api/projects/:id/cells): SQL, texto,
 * visualização e filtro, intercalados com as células de IA (mensagens do chat)
 * pelo `afterMessageId`. Texto e configuração são salvos com atraso enquanto o
 * usuário digita; executar salva antes. Mudar o valor de um filtro reexecuta os
 * blocos SQL que dependem dele (direta ou indiretamente).
 */
import { create } from "zustand";
import type { BlockConfig, BlockType, DashboardLayout, NotebookBlock } from "@shared/domain/cells";
import { dependsOnBlock, dependsOnVariable } from "@shared/domain/notebook-sql";
import { api } from "@/lib/api/client";

type LoadState = { status: "loading" | "ready" | "error"; error?: string };
type Placement = { id: string; afterMessageId: string | null; position: number };

type CellsStore = {
  cellsByProject: Record<string, NotebookBlock[]>;
  loadState: Record<string, LoadState>;
  running: Record<string, boolean>;
  errors: Record<string, string | undefined>;
  /** Bloco recém-criado: recebe o foco uma vez. */
  focusId: string | null;

  load: (projectId: string) => Promise<void>;
  add: (
    projectId: string,
    input: { type?: BlockType; afterMessageId: string | null; sql?: string; title?: string; config?: BlockConfig },
  ) => Promise<NotebookBlock>;
  edit: (projectId: string, cellId: string, patch: { sql?: string; title?: string; config?: BlockConfig }) => void;
  rename: (projectId: string, cellId: string, name: string) => Promise<void>;
  setLayout: (projectId: string, cellId: string, layout: DashboardLayout | null) => Promise<void>;
  reorder: (projectId: string, placements: Placement[]) => Promise<void>;
  run: (projectId: string, cellId: string) => Promise<void>;
  /** Novo valor de filtro: salva e reexecuta o que depende dele. */
  setInputValue: (projectId: string, cellId: string, value: string) => Promise<void>;
  askAi: (
    projectId: string,
    cellId: string,
    input: { mode: "editar" | "corrigir"; instruction?: string; error?: string },
  ) => Promise<string>;
  remove: (projectId: string, cellId: string) => Promise<void>;
  clearFocus: () => void;
};

const SAVE_DELAY_MS = 600;
const pendingSaves = new Map<string, { timer: ReturnType<typeof setTimeout>; flush: () => Promise<void> }>();

const cellsPath = (projectId: string, cellId?: string) =>
  `/api/projects/${projectId}/cells${cellId ? `/${cellId}` : ""}`;

export const useCellsStore = create<CellsStore>((set, get) => {
  const blocksOf = (projectId: string) => get().cellsByProject[projectId] ?? [];

  const setBlocks = (projectId: string, blocks: NotebookBlock[]) =>
    set({ cellsByProject: { ...get().cellsByProject, [projectId]: blocks } });

  const replace = (projectId: string, block: NotebookBlock) =>
    setBlocks(projectId, blocksOf(projectId).map((entry) => (entry.id === block.id ? block : entry)));

  const patchLocal = (projectId: string, cellId: string, patch: Partial<NotebookBlock>) =>
    setBlocks(projectId, blocksOf(projectId).map((entry) => (entry.id === cellId ? { ...entry, ...patch } : entry)));

  const setError = (cellId: string, error: string | undefined) =>
    set({ errors: { ...get().errors, [cellId]: error } });

  const flushSave = async (cellId: string) => {
    const pending = pendingSaves.get(cellId);
    if (!pending) return;
    clearTimeout(pending.timer);
    await pending.flush();
  };

  /** Executa em sequência (dependências primeiro, pela ordem do notebook). */
  const runMany = async (projectId: string, ids: string[]) => {
    for (const id of ids) await get().run(projectId, id);
  };

  return {
    cellsByProject: {},
    loadState: {},
    running: {},
    errors: {},
    focusId: null,

    load: async (projectId) => {
      const current = get().loadState[projectId];
      if (current?.status === "loading" || current?.status === "ready") return;
      set({ loadState: { ...get().loadState, [projectId]: { status: "loading" } } });
      try {
        setBlocks(projectId, await api<NotebookBlock[]>(cellsPath(projectId)));
        set({ loadState: { ...get().loadState, [projectId]: { status: "ready" } } });
      } catch (error) {
        set({
          loadState: { ...get().loadState, [projectId]: { status: "error", error: (error as Error).message } },
        });
      }
    },

    add: async (projectId, input) => {
      const block = await api<NotebookBlock>(cellsPath(projectId), {
        method: "POST",
        json: {
          type: input.type ?? "sql",
          afterMessageId: input.afterMessageId,
          sql: input.sql ?? "",
          title: input.title ?? "",
          ...(input.config && { config: input.config }),
        },
      });
      setBlocks(projectId, [...blocksOf(projectId), block]);
      set({ focusId: block.id });
      return block;
    },

    edit: (projectId, cellId, patch) => {
      const current = blocksOf(projectId).find((block) => block.id === cellId);
      if (!current) return;
      patchLocal(projectId, cellId, {
        ...patch,
        ...(patch.config && { config: { ...current.config, ...patch.config } }),
      });
      const previous = pendingSaves.get(cellId);
      if (previous) clearTimeout(previous.timer);
      const flush = async () => {
        pendingSaves.delete(cellId);
        const block = blocksOf(projectId).find((entry) => entry.id === cellId);
        if (!block) return;
        try {
          await api<NotebookBlock>(cellsPath(projectId, cellId), {
            method: "PATCH",
            json: { sql: block.sql, title: block.title, config: block.config },
          });
        } catch (error) {
          setError(cellId, `Não foi possível salvar: ${(error as Error).message}`);
        }
      };
      pendingSaves.set(cellId, { timer: setTimeout(() => void flush(), SAVE_DELAY_MS), flush });
    },

    rename: async (projectId, cellId, name) => {
      replace(projectId, await api<NotebookBlock>(cellsPath(projectId, cellId), { method: "PATCH", json: { name } }));
    },

    setLayout: async (projectId, cellId, layout) => {
      patchLocal(projectId, cellId, { layout });
      replace(projectId, await api<NotebookBlock>(cellsPath(projectId, cellId), { method: "PATCH", json: { layout } }));
    },

    reorder: async (projectId, placements) => {
      if (placements.length === 0) return;
      const byId = new Map(placements.map((entry) => [entry.id, entry]));
      setBlocks(
        projectId,
        blocksOf(projectId).map((block) => {
          const next = byId.get(block.id);
          return next ? { ...block, afterMessageId: next.afterMessageId, position: next.position } : block;
        }),
      );
      setBlocks(
        projectId,
        await api<NotebookBlock[]>(`${cellsPath(projectId)}/reorder`, { method: "POST", json: { items: placements } }),
      );
    },

    run: async (projectId, cellId) => {
      if (get().running[cellId]) return;
      set({ running: { ...get().running, [cellId]: true } });
      setError(cellId, undefined);
      try {
        // o SQL pode usar outros blocos e filtros: tudo salvo antes de executar
        await Promise.all([...pendingSaves.keys()].map(flushSave));
        replace(projectId, await api<NotebookBlock>(`${cellsPath(projectId, cellId)}/run`, { method: "POST" }));
      } catch (error) {
        setError(cellId, (error as Error).message);
      } finally {
        set({ running: { ...get().running, [cellId]: false } });
      }
      // quem usa este bloco como tabela e já tinha resultado fica desatualizado: reexecuta
      const blocks = blocksOf(projectId);
      const dependents = blocks.filter(
        (block) => block.type === "sql" && block.result && block.id !== cellId && dependsOnBlock(block, blocks, cellId),
      );
      if (!get().errors[cellId] && dependents.length > 0) await runMany(projectId, dependents.map((block) => block.id));
    },

    setInputValue: async (projectId, cellId, value) => {
      const input = blocksOf(projectId).find((block) => block.id === cellId);
      if (!input) return;
      get().edit(projectId, cellId, { config: { value } });
      await flushSave(cellId);
      const blocks = blocksOf(projectId);
      const affected = blocks.filter(
        (block) => block.type === "sql" && block.sql.trim() && dependsOnVariable(block, blocks, input.name),
      );
      // só os "topos": os que dependem de outro afetado rodam em cascata pelo run()
      const roots = affected.filter(
        (block) => !affected.some((other) => other.id !== block.id && dependsOnBlock(block, blocks, other.id)),
      );
      await runMany(projectId, roots.map((block) => block.id));
    },

    askAi: async (projectId, cellId, input) => {
      await flushSave(cellId);
      const { sql } = await api<{ sql: string }>(`${cellsPath(projectId, cellId)}/ai`, {
        method: "POST",
        json: { mode: input.mode, instruction: input.instruction ?? "", error: input.error ?? "" },
      });
      return sql;
    },

    remove: async (projectId, cellId) => {
      const pending = pendingSaves.get(cellId);
      if (pending) clearTimeout(pending.timer);
      pendingSaves.delete(cellId);
      await api(cellsPath(projectId, cellId), { method: "DELETE" });
      setBlocks(projectId, blocksOf(projectId).filter((block) => block.id !== cellId));
    },

    clearFocus: () => set({ focusId: null }),
  };
});
