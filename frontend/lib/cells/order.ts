/**
 * Ordem do notebook: mensagens do chat (células de IA) e blocos numa sequência
 * só. Mover um bloco troca de lugar com o vizinho; ao passar por uma pergunta ao
 * agente ele pula a troca inteira (pergunta + resposta), nunca fica no meio.
 */
import type { NotebookBlock } from "@shared/domain/cells";

export type ThreadMessage = { id: string; role: string };

type Item = { kind: "msg"; id: string; turnEnd: boolean } | { kind: "block"; block: NotebookBlock };

export type Placement = { id: string; afterMessageId: string | null; position: number };

const byPosition = (a: NotebookBlock, b: NotebookBlock) =>
  a.position - b.position || a.createdAt.localeCompare(b.createdAt);

/** Sequência atual: blocos do topo, cada mensagem seguida dos seus blocos, órfãos no fim. */
export const notebookSequence = (messages: ThreadMessage[], blocks: NotebookBlock[]): Item[] => {
  const ids = new Set(messages.map((message) => message.id));
  const after = (anchor: string | null) =>
    blocks
      .filter((block) => block.afterMessageId === anchor)
      .sort(byPosition)
      .map((block): Item => ({ kind: "block", block }));
  const items: Item[] = [...after(null)];
  messages.forEach((message, index) => {
    const next = messages[index + 1];
    items.push({ kind: "msg", id: message.id, turnEnd: !next || next.role !== "assistant" });
    items.push(...after(message.id));
  });
  const orphans = blocks
    .filter((block) => block.afterMessageId !== null && !ids.has(block.afterMessageId))
    .sort(byPosition);
  items.push(...orphans.map((block): Item => ({ kind: "block", block })));
  return items;
};

/** Âncora e posição de cada bloco a partir da sequência (só os que mudaram). */
const placementsOf = (items: Item[]): Placement[] => {
  let anchor: string | null = null;
  let position = 0;
  const changed: Placement[] = [];
  for (const item of items) {
    if (item.kind === "msg") {
      anchor = item.id;
      position = 0;
      continue;
    }
    if (item.block.afterMessageId !== anchor || item.block.position !== position) {
      changed.push({ id: item.block.id, afterMessageId: anchor, position });
    }
    position++;
  }
  return changed;
};

/** Novas posições ao mover o bloco uma casa para cima (-1) ou para baixo (+1). */
export const moveBlock = (messages: ThreadMessage[], blocks: NotebookBlock[], blockId: string, dir: -1 | 1) => {
  const items = notebookSequence(messages, blocks);
  let index = items.findIndex((item) => item.kind === "block" && item.block.id === blockId);
  if (index < 0) return [];
  const step = () => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return false;
    [items[index], items[target]] = [items[target], items[index]];
    index = target;
    return true;
  };
  if (!step()) return [];
  // atravessou uma mensagem que não fecha a troca (pergunta sem a resposta): continua
  for (;;) {
    const crossed = items[index - dir];
    const landedBetween = crossed?.kind === "msg" && (dir === 1 ? !crossed.turnEnd : !isTurnStart(items, index - dir));
    if (!landedBetween || !step()) break;
  }
  return placementsOf(items);
};

/** A mensagem em `index` começa uma troca (é a primeira ou vem depois de um fim de troca)? */
const isTurnStart = (items: Item[], index: number) => {
  for (let i = index - 1; i >= 0; i--) {
    const item = items[i];
    if (item.kind === "msg") return item.turnEnd;
  }
  return true;
};

export const canMove = (messages: ThreadMessage[], blocks: NotebookBlock[], blockId: string, dir: -1 | 1) => {
  const items = notebookSequence(messages, blocks);
  const index = items.findIndex((item) => item.kind === "block" && item.block.id === blockId);
  return index >= 0 && index + dir >= 0 && index + dir < items.length;
};
