/**
 * Montagem do SQL de um bloco do notebook (funções puras, usadas no backend
 * para executar e no frontend para saber o que reexecutar):
 *
 * - {{nome}}  → valor do bloco de input `nome`, sempre como literal escapado
 *               (texto, data ou NULL) — nunca SQL cru vindo do usuário.
 * - resultado_1 usado como tabela → CTE com o SQL do bloco `resultado_1`
 *   (recursivo, com detecção de ciclo). Não copia dados: tudo roda no banco.
 */
import type { NotebookBlock } from "./cells";

type Block = Pick<NotebookBlock, "id" | "type" | "name" | "sql" | "config">;

export class NotebookSqlError extends Error {}

const VARIABLE = /\{\{\s*([a-z_][a-z0-9_]*)\s*\}\}/gi;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Remove comentários e literais de texto antes de procurar nomes de blocos. */
const codeOnly = (sql: string) =>
  sql
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/'(?:[^']|'')*'/g, "''");

const trimSql = (sql: string) => sql.trim().replace(/;\s*$/, "").trim();

export const variablesIn = (sql: string) =>
  [...codeOnly(sql).matchAll(VARIABLE)].map((match) => match[1].toLowerCase());

/** Nomes de outros blocos SQL usados como tabela neste SQL. */
export const blockRefsIn = (sql: string, blocks: Block[], selfId?: string) => {
  const code = codeOnly(sql).toLowerCase();
  return blocks.filter(
    (block) =>
      block.type === "sql" &&
      block.id !== selfId &&
      block.name &&
      new RegExp(`(?<![\\w."])${block.name}(?![\\w"])`).test(code),
  );
};

export const sqlLiteral = (value: string | undefined, inputKind: string | undefined) => {
  const text = (value ?? "").trim();
  if (!text) return "NULL";
  if (inputKind === "data") {
    if (!DATE_ONLY.test(text)) throw new NotebookSqlError(`Data inválida: "${text}" (use AAAA-MM-DD).`);
    return `DATE '${text}'`;
  }
  return `'${text.replaceAll("'", "''")}'`;
};

const substituteVariables = (sql: string, blocks: Block[]) =>
  sql.replace(VARIABLE, (_, raw: string) => {
    const name = raw.toLowerCase();
    const input = blocks.find((block) => block.type === "input" && block.name === name);
    if (!input) throw new NotebookSqlError(`A variável {{${name}}} não existe. Crie um bloco de filtro com esse nome.`);
    return sqlLiteral(input.config.value, input.config.inputKind);
  });

/** Blocos SQL de que `target` depende, em ordem de execução (dependências antes). */
const dependencyChain = (target: Block, blocks: Block[]) => {
  const ordered: Block[] = [];
  const visiting = new Set<string>();
  const done = new Set<string>();
  const visit = (block: Block, path: string[]) => {
    if (done.has(block.id)) return;
    if (visiting.has(block.id)) {
      throw new NotebookSqlError(`Referência circular entre blocos: ${[...path, block.name].join(" → ")}.`);
    }
    visiting.add(block.id);
    for (const dep of blockRefsIn(block.sql, blocks, block.id)) visit(dep, [...path, block.name]);
    visiting.delete(block.id);
    done.add(block.id);
    if (block.id !== target.id) ordered.push(block);
  };
  visit(target, []);
  return ordered;
};

/** SQL final do bloco: variáveis trocadas e blocos referenciados viram CTEs. */
export const compileBlockSql = (target: Block, blocks: Block[]) => {
  const own = trimSql(target.sql);
  if (!own) throw new NotebookSqlError("O bloco está vazio.");
  const deps = dependencyChain(target, blocks);
  for (const dep of deps) {
    if (!trimSql(dep.sql)) throw new NotebookSqlError(`O bloco ${dep.name} (usado aqui) está vazio.`);
  }
  const body = substituteVariables(own, blocks);
  if (deps.length === 0) return body;

  const ctes = deps.map((dep) => `${dep.name} AS (\n${substituteVariables(trimSql(dep.sql), blocks)}\n)`).join(",\n");
  const leadingWith = /^\s*with\s+(recursive\s+)?/i.exec(body);
  if (!leadingWith) return `WITH ${ctes}\n${body}`;
  // WITH RECURSIVE vale para toda a lista de CTEs, então o prefixo é preservado.
  const keyword = leadingWith[1] ? "WITH RECURSIVE" : "WITH";
  return `${keyword} ${ctes},\n${body.slice(leadingWith[0].length)}`;
};

/** O bloco SQL depende (direta ou indiretamente) da variável `name`? */
export const dependsOnVariable = (target: Block, blocks: Block[], name: string) => {
  try {
    return [target, ...dependencyChain(target, blocks)].some((block) => variablesIn(block.sql).includes(name));
  } catch {
    return false;
  }
};

/** O bloco SQL usa (direta ou indiretamente) o resultado do bloco `sourceId`? */
export const dependsOnBlock = (target: Block, blocks: Block[], sourceId: string) => {
  try {
    return dependencyChain(target, blocks).some((block) => block.id === sourceId);
  } catch {
    return false;
  }
};
