import "./setup";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { NotebookBlock } from "@shared/domain/cells";
import { blockRefsIn, compileBlockSql, dependsOnVariable, NotebookSqlError } from "@shared/domain/notebook-sql";

type Block = Pick<NotebookBlock, "id" | "type" | "name" | "sql" | "config">;

const sql = (id: string, name: string, text: string): Block => ({ id, type: "sql", name, sql: text, config: {} });
const input = (name: string, value: string, inputKind: "lista" | "data" | "texto" = "lista"): Block => ({
  id: `in-${name}`,
  type: "input",
  name,
  sql: "",
  config: { inputKind, value },
});

test("troca {{variavel}} por literal escapado", () => {
  const blocks = [input("uf", "PI' OR '1'='1"), sql("a", "resultado_1", "SELECT * FROM casos WHERE uf = {{uf}};")];
  assert.equal(compileBlockSql(blocks[1], blocks), "SELECT * FROM casos WHERE uf = 'PI'' OR ''1''=''1'");
});

test("input vazio vira NULL e data é validada", () => {
  const vazio = [input("uf", ""), sql("a", "r", "SELECT {{uf}}")];
  assert.equal(compileBlockSql(vazio[1], vazio), "SELECT NULL");
  const data = [input("inicio", "2024-01-31", "data"), sql("a", "r", "SELECT {{inicio}}")];
  assert.equal(compileBlockSql(data[1], data), "SELECT DATE '2024-01-31'");
  const ruim = [input("inicio", "31/01/2024", "data"), sql("a", "r", "SELECT {{inicio}}")];
  assert.throws(() => compileBlockSql(ruim[1], ruim), NotebookSqlError);
});

test("variável inexistente dá erro claro", () => {
  const blocks = [sql("a", "r", "SELECT {{nada}}")];
  assert.throws(() => compileBlockSql(blocks[0], blocks), /\{\{nada\}\} não existe/);
});

test("bloco referenciado vira CTE, em ordem de dependência", () => {
  const blocks = [
    sql("a", "base", "SELECT uf, casos FROM dengue"),
    sql("b", "por_uf", "SELECT uf, SUM(casos) AS total FROM base GROUP BY uf"),
    sql("c", "top", "SELECT * FROM por_uf ORDER BY total DESC LIMIT 5"),
  ];
  assert.equal(
    compileBlockSql(blocks[2], blocks),
    "WITH base AS (\nSELECT uf, casos FROM dengue\n),\npor_uf AS (\nSELECT uf, SUM(casos) AS total FROM base GROUP BY uf\n)\nSELECT * FROM por_uf ORDER BY total DESC LIMIT 5",
  );
});

test("junta com o WITH que o próprio bloco já tem", () => {
  const blocks = [sql("a", "base", "SELECT 1 AS x"), sql("b", "r", "WITH y AS (SELECT * FROM base) SELECT * FROM y")];
  assert.equal(compileBlockSql(blocks[1], blocks), "WITH base AS (\nSELECT 1 AS x\n),\ny AS (SELECT * FROM base) SELECT * FROM y");
});

test("preserva WITH RECURSIVE do próprio bloco", () => {
  const blocks = [
    sql("a", "base", "SELECT 1 AS n"),
    sql("b", "r", "WITH RECURSIVE s(n) AS (SELECT n FROM base UNION ALL SELECT n + 1 FROM s WHERE n < 3) SELECT * FROM s"),
  ];
  assert.equal(
    compileBlockSql(blocks[1], blocks),
    "WITH RECURSIVE base AS (\nSELECT 1 AS n\n),\ns(n) AS (SELECT n FROM base UNION ALL SELECT n + 1 FROM s WHERE n < 3) SELECT * FROM s",
  );
});

test("nome em texto, comentário ou coluna qualificada não conta como referência", () => {
  const blocks = [sql("a", "base", "SELECT 1"), sql("b", "r", "SELECT 'base', t.base FROM t -- base")];
  assert.deepEqual(blockRefsIn(blocks[1].sql, blocks, "b"), []);
});

test("ciclo entre blocos é recusado", () => {
  const blocks = [sql("a", "x", "SELECT * FROM y"), sql("b", "y", "SELECT * FROM x")];
  assert.throws(() => compileBlockSql(blocks[0], blocks), /circular/);
});

test("dependência indireta de variável", () => {
  const blocks = [input("uf", "PI"), sql("a", "base", "SELECT * FROM t WHERE uf = {{uf}}"), sql("b", "r", "SELECT * FROM base")];
  assert.equal(dependsOnVariable(blocks[2], blocks, "uf"), true);
  assert.equal(dependsOnVariable(blocks[2], blocks, "ano"), false);
});
