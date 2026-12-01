import assert from "node:assert/strict";
import { test } from "node:test";
import { moveBlock } from "../lib/cells/order.ts";

const block = (id: string, afterMessageId: string | null, position = 0) =>
  ({ id, afterMessageId, position, createdAt: "2026-01-01T00:00:00Z" }) as never;

// duas trocas com o agente: u1 → a1, u2 → a2
const messages = [
  { id: "u1", role: "user" },
  { id: "a1", role: "assistant" },
  { id: "u2", role: "user" },
  { id: "a2", role: "assistant" },
];

test("descer um bloco do topo pula a troca inteira (fica depois da resposta)", () => {
  assert.deepEqual(moveBlock(messages, [block("b", null)], "b", 1), [{ id: "b", afterMessageId: "a1", position: 0 }]);
});

test("subir um bloco depois de a2 pula a pergunta u2 e para depois de a1", () => {
  assert.deepEqual(moveBlock(messages, [block("b", "a2")], "b", -1), [{ id: "b", afterMessageId: "a1", position: 0 }]);
});

test("subir um bloco depois de a1 vai para o topo", () => {
  assert.deepEqual(moveBlock(messages, [block("b", "a1")], "b", -1), [{ id: "b", afterMessageId: null, position: 0 }]);
});

test("dois blocos no mesmo ponto trocam de posição", () => {
  const blocks = [block("x", "a1", 0), block("y", "a1", 1)];
  assert.deepEqual(moveBlock(messages, blocks, "y", -1), [
    { id: "y", afterMessageId: "a1", position: 0 },
    { id: "x", afterMessageId: "a1", position: 1 },
  ]);
});

test("no fim do notebook não desce mais", () => {
  assert.deepEqual(moveBlock(messages, [block("b", "a2")], "b", 1), []);
});

test("pergunta ainda sem resposta conta como fim de troca", () => {
  const pending = [...messages, { id: "u3", role: "user" }];
  assert.deepEqual(moveBlock(pending, [block("b", "a2")], "b", 1), [{ id: "b", afterMessageId: "u3", position: 0 }]);
});
