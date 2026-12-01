import { randomUUID } from "node:crypto";
import { generateText } from "ai";
import { and, asc, eq, isNull, max } from "drizzle-orm";
import {
  defaultDashboardWidth,
  isValidBlockName,
  MAX_CELLS_PER_PROJECT,
  nextBlockName,
  type BlockConfig,
  type BlockType,
  type DashboardLayout,
  type NotebookBlock,
} from "@shared/domain/cells";
import { compileBlockSql, NotebookSqlError } from "@shared/domain/notebook-sql";
import { isWorkspaceSource } from "@shared/domain/sources";
import { aiModel } from "./ai";
import { db, schema } from "./db";
import { HttpError, notFound } from "./http";
import { getSourceRow, runQuery, toAnalyticResult } from "./sources/service";
import { assertReadOnlySql } from "./sources/sql";

type CellRow = typeof schema.notebookCells.$inferSelect;
type ResultRow = typeof schema.results.$inferSelect;
type ProjectRow = typeof schema.projects.$inferSelect;

const toBlock = (row: CellRow, result: ResultRow | null): NotebookBlock => ({
  id: row.id,
  projectId: row.projectId,
  type: row.type,
  name: row.name,
  afterMessageId: row.afterMessageId,
  position: row.position,
  title: row.title,
  sql: row.sql,
  config: row.config,
  layout: row.layout,
  sourceId: row.sourceId,
  result: result ? toAnalyticResult(result) : null,
  ranSql: row.ranSql,
  runNumber: row.runNumber,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const selectBlocks = (projectId: string) =>
  db
    .select({ cell: schema.notebookCells, result: schema.results })
    .from(schema.notebookCells)
    .leftJoin(schema.results, eq(schema.results.id, schema.notebookCells.resultId))
    .where(eq(schema.notebookCells.projectId, projectId))
    .orderBy(asc(schema.notebookCells.position), asc(schema.notebookCells.createdAt));

export const listCells = async (projectId: string) =>
  (await selectBlocks(projectId)).map(({ cell, result }) => toBlock(cell, result));

const getCellRow = async (projectId: string, cellId: string) => {
  const [row] = await db
    .select()
    .from(schema.notebookCells)
    .where(and(eq(schema.notebookCells.id, cellId), eq(schema.notebookCells.projectId, projectId)));
  if (!row) throw notFound("Bloco");
  return row;
};

const getCell = async (projectId: string, cellId: string) => {
  const found = (await selectBlocks(projectId)).find(({ cell }) => cell.id === cellId);
  if (!found) throw notFound("Bloco");
  return toBlock(found.cell, found.result);
};

const NAME_PREFIX: Record<BlockType, string> = {
  sql: "resultado",
  texto: "texto",
  visualizacao: "grafico",
  input: "filtro",
};

const defaultConfig = (type: BlockType, rows: CellRow[]): BlockConfig => {
  const lastSql = [...rows].reverse().find((row) => row.type === "sql");
  switch (type) {
    case "texto":
      return { markdown: "" };
    case "visualizacao":
      return { fromBlockId: lastSql?.id ?? null, kind: "barras" };
    case "input":
      return { inputKind: "lista", label: "Filtro", value: "", options: [] };
    default:
      return {};
  }
};

export const createCell = async (
  projectId: string,
  input: { type: BlockType; afterMessageId: string | null; sql: string; title: string; config?: BlockConfig },
) => {
  const rows = await db.select().from(schema.notebookCells).where(eq(schema.notebookCells.projectId, projectId));
  if (rows.length >= MAX_CELLS_PER_PROJECT) {
    throw new HttpError(409, `O notebook atingiu o limite de ${MAX_CELLS_PER_PROJECT} blocos.`);
  }
  // o bloco novo entra no fim do grupo que fica depois da mesma mensagem
  const [last] = await db
    .select({ position: max(schema.notebookCells.position) })
    .from(schema.notebookCells)
    .where(
      and(
        eq(schema.notebookCells.projectId, projectId),
        input.afterMessageId === null
          ? isNull(schema.notebookCells.afterMessageId)
          : eq(schema.notebookCells.afterMessageId, input.afterMessageId),
      ),
    );
  const id = randomUUID();
  await db.insert(schema.notebookCells).values({
    id,
    projectId,
    type: input.type,
    name: nextBlockName(NAME_PREFIX[input.type], rows.map((row) => row.name)),
    config: { ...defaultConfig(input.type, rows), ...input.config },
    afterMessageId: input.afterMessageId,
    position: (last?.position ?? -1) + 1,
    sql: input.sql,
    title: input.title.trim(),
  });
  return getCell(projectId, id);
};

export const updateCell = async (
  projectId: string,
  cellId: string,
  patch: { sql?: string; title?: string; name?: string; config?: BlockConfig; layout?: DashboardLayout | null },
) => {
  const row = await getCellRow(projectId, cellId);
  let name: string | undefined;
  if (patch.name !== undefined && patch.name !== row.name) {
    name = patch.name.trim().toLowerCase();
    if (!isValidBlockName(name)) {
      throw new HttpError(400, "Nome inválido: use letras minúsculas, números e _ (começando por letra).");
    }
    const [clash] = await db
      .select({ id: schema.notebookCells.id })
      .from(schema.notebookCells)
      .where(and(eq(schema.notebookCells.projectId, projectId), eq(schema.notebookCells.name, name)));
    if (clash) throw new HttpError(409, `Já existe um bloco chamado ${name} neste notebook.`);
  }
  await db
    .update(schema.notebookCells)
    .set({
      ...(patch.sql !== undefined && { sql: patch.sql }),
      ...(patch.title !== undefined && { title: patch.title.trim() }),
      ...(name !== undefined && { name }),
      ...(patch.config !== undefined && { config: { ...row.config, ...patch.config } }),
      ...(patch.layout !== undefined && {
        layout: patch.layout && { ...patch.layout, w: patch.layout.w ?? defaultDashboardWidth(row.type) },
      }),
    })
    .where(eq(schema.notebookCells.id, cellId));
  return getCell(projectId, cellId);
};

/** Nova ordem dos blocos (mover para cima/baixo, entre perguntas ao agente). */
export const reorderCells = async (
  projectId: string,
  items: { id: string; afterMessageId: string | null; position: number }[],
) => {
  await db.transaction(async (tx) => {
    for (const item of items) {
      await tx
        .update(schema.notebookCells)
        .set({ afterMessageId: item.afterMessageId, position: item.position })
        .where(and(eq(schema.notebookCells.id, item.id), eq(schema.notebookCells.projectId, projectId)));
    }
  });
  return listCells(projectId);
};

export const deleteCell = async (projectId: string, cellId: string) => {
  await getCellRow(projectId, cellId);
  await db.delete(schema.notebookCells).where(eq(schema.notebookCells.id, cellId));
};

/** SQL final do bloco (variáveis e blocos referenciados resolvidos). */
const compileFor = (row: CellRow, rows: CellRow[]) => {
  try {
    return compileBlockSql(row, rows);
  } catch (error) {
    if (error instanceof NotebookSqlError) throw new HttpError(400, error.message);
    throw error;
  }
};

const activeDataset = async (project: ProjectRow) => {
  if (!project.sourceId) throw new HttpError(400, "Escolha um dataset para o projeto antes de executar.");
  const source = await getSourceRow(project.sourceId);
  if (!isWorkspaceSource(source)) throw new HttpError(400, "O notebook só executa SQL em datasets prontos.");
  return source;
};

/** Executa o bloco SQL no dataset ativo do projeto e guarda o resultado (com o nº da execução). */
export const runCell = async (userId: string, project: ProjectRow, cellId: string) => {
  const cell = await getCellRow(project.id, cellId);
  if (cell.type !== "sql") throw new HttpError(400, "Só blocos SQL são executados.");
  const rows = await db.select().from(schema.notebookCells).where(eq(schema.notebookCells.projectId, project.id));
  assertReadOnlySql(cell.sql);
  const compiled = compileFor(cell, rows);
  const source = await activeDataset(project);

  const result = await runQuery(userId, {
    sourceId: source.id,
    projectId: project.id,
    sql: compiled,
    title: cell.title || cell.name,
  });
  const [counter] = await db
    .select({ last: max(schema.notebookCells.runNumber) })
    .from(schema.notebookCells)
    .where(eq(schema.notebookCells.projectId, project.id));
  await db
    .update(schema.notebookCells)
    .set({ resultId: result.id, sourceId: source.id, ranSql: cell.sql, runNumber: (counter?.last ?? 0) + 1 })
    .where(eq(schema.notebookCells.id, cell.id));
  return getCell(project.id, cell.id);
};

const MAX_TABLES_FOR_AI = 30;
const MAX_COLUMNS_FOR_AI = 50;

const extractSql = (text: string) => {
  const fenced = /```(?:sql)?\s*([\s\S]*?)```/i.exec(text);
  return (fenced ? fenced[1] : text).trim();
};

/**
 * "Editar com IA" / "Corrigir com IA" de um bloco SQL: devolve o SQL novo, sem
 * salvar (o usuário vê e decide). Contexto: schema do dataset, outros blocos e filtros.
 */
export const aiForCell = async (
  project: ProjectRow,
  cellId: string,
  input: { mode: "editar" | "corrigir"; instruction: string; error: string },
) => {
  const cell = await getCellRow(project.id, cellId);
  if (cell.type !== "sql") throw new HttpError(400, "A IA de bloco é para blocos SQL.");
  const source = await activeDataset(project);
  const rows = await db.select().from(schema.notebookCells).where(eq(schema.notebookCells.projectId, project.id));

  const tables = source.tables
    .slice(0, MAX_TABLES_FOR_AI)
    .map(
      (table) =>
        `- ${table.name}: ${table.columns
          .slice(0, MAX_COLUMNS_FOR_AI)
          .map((column) => `${column.name}:${column.kind}`)
          .join(", ")}`,
    )
    .join("\n");
  const otherBlocks = rows
    .filter((row) => row.type === "sql" && row.id !== cell.id && row.sql.trim())
    .map((row) => `- ${row.name}: ${row.sql.replace(/\s+/g, " ").slice(0, 300)}`)
    .join("\n");
  const inputs = rows
    .filter((row) => row.type === "input")
    .map((row) => `- {{${row.name}}} = ${JSON.stringify(row.config.value ?? "")} (${row.config.inputKind ?? "lista"})`)
    .join("\n");
  const dialect = source.kind === "postgresql" ? "PostgreSQL" : "DuckDB (sintaxe próxima do PostgreSQL)";

  const system = [
    "Você escreve SQL de leitura para um bloco de notebook do SIGDATA.",
    `Dialeto: ${dialect}. Responda APENAS com o SQL final dentro de um bloco \`\`\`sql, sem explicação.`,
    "Uma única consulta SELECT/WITH. Use somente tabelas e colunas listadas.",
    "Outros blocos podem ser usados como tabela pelo nome. Filtros entram como {{nome}} sem aspas (o sistema escapa).",
    `Tabelas do dataset "${source.name}":`,
    tables,
    otherBlocks ? `Blocos SQL do notebook:\n${otherBlocks}` : "",
    inputs ? `Filtros disponíveis:\n${inputs}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const prompt =
    input.mode === "corrigir"
      ? `Corrija o SQL abaixo. Erro ao executar:\n${input.error || "(sem mensagem)"}\n\nSQL:\n${cell.sql}`
      : `${cell.sql.trim() ? `SQL atual:\n${cell.sql}\n\n` : ""}Pedido: ${input.instruction}`;

  const { text } = await generateText({ model: await aiModel(), system, prompt, maxOutputTokens: 700, maxRetries: 1 });
  const sql = extractSql(text);
  if (!sql) throw new HttpError(502, "A IA não devolveu um SQL. Tente reformular o pedido.");
  return { sql };
};

const PROMPT_CELLS = 6;

/**
 * Blocos do notebook resumidos para o prompt do agente (sem linhas: o limite de
 * tokens por minuto é curto). Com o resultId a IA pode desenhar o resultado.
 */
export const describeCellsForPrompt = async (projectId: string) => {
  const blocks = await listCells(projectId);
  const ran = blocks.filter((block) => block.type === "sql" && block.result).slice(-PROMPT_CELLS);
  const inputs = blocks.filter((block) => block.type === "input");
  if (ran.length === 0 && inputs.length === 0) return "";
  const lines = ran.map((block) => {
    const result = block.result!;
    const cols = result.columns.map((column) => column.name).join(", ");
    const sql = block.sql.replace(/\s+/g, " ").trim().slice(0, 400);
    return `- ${block.name} [${block.runNumber ?? "?"}] "${block.title || block.name}" resultId=${result.id} · ${result.rowCount} linha(s) · colunas: ${cols}\n  SQL: ${sql}`;
  });
  return [
    "Notebook do usuário (blocos SQL executados, mais recentes por último). Use o resultId em",
    "create_visualization quando ele pedir para desenhar um desses resultados:",
    ...lines,
    ...(inputs.length > 0
      ? ["Filtros do notebook:", ...inputs.map((block) => `- ${block.name} = ${JSON.stringify(block.config.value ?? "")}`)]
      : []),
  ].join("\n");
};
