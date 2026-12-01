import type { WidgetKind } from "../panel";
import type { AnalyticResult } from "./sources";

/**
 * Blocos do notebook do projeto. Ficam intercalados com as células de IA (as
 * mensagens do chat): `afterMessageId` é a mensagem depois da qual o bloco
 * aparece (`null` = antes de qualquer mensagem); no mesmo ponto vale `position`.
 *
 * - sql          — consulta no dataset ativo; o resultado vira a "tabela" `name`
 *                  que outros blocos SQL podem consultar.
 * - texto        — Markdown para documentar a análise.
 * - visualizacao — gráfico sem código sobre o resultado de um bloco SQL.
 * - input        — valor (lista, data, texto) usado no SQL como {{name}}.
 */
export const BLOCK_TYPES = ["sql", "texto", "visualizacao", "input"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  sql: "SQL",
  texto: "Texto",
  visualizacao: "Visualização",
  input: "Filtro",
};

export const INPUT_KINDS = ["lista", "data", "texto"] as const;
export type InputKind = (typeof INPUT_KINDS)[number];

export const INPUT_KIND_LABELS: Record<InputKind, string> = {
  lista: "Lista",
  data: "Data",
  texto: "Texto livre",
};

/** Configuração por tipo (campos opcionais; cada tipo usa os seus). */
export type BlockConfig = {
  /** texto */
  markdown?: string;
  /** visualizacao e input (opções da lista): bloco SQL de origem. */
  fromBlockId?: string | null;
  /** visualizacao */
  kind?: WidgetKind;
  x?: string;
  y?: string;
  /** input */
  inputKind?: InputKind;
  label?: string;
  value?: string;
  /** input lista: opções fixas, ou a coluna `column` do bloco `fromBlockId`. */
  options?: string[];
  column?: string | null;
};

export const DASHBOARD_WIDTHS = [3, 4, 6, 12] as const;
export type DashboardWidth = (typeof DASHBOARD_WIDTHS)[number];

/** Lugar do bloco no modo dashboard da página. */
export type DashboardLayout = { visible: boolean; w: DashboardWidth; order: number };

export type NotebookBlock = {
  id: string;
  projectId: string;
  type: BlockType;
  /** Nome de variável: tabela (sql) ou {{valor}} (input). */
  name: string;
  afterMessageId: string | null;
  position: number;
  title: string;
  sql: string;
  config: BlockConfig;
  layout: DashboardLayout | null;
  /** Dataset em que a última execução rodou. */
  sourceId: string | null;
  /** Última execução (as linhas vêm do resultado salvo). */
  result: AnalyticResult | null;
  /** SQL do bloco na última execução (para avisar que foi editado depois). */
  ranSql: string | null;
  /** Nº da execução no projeto, como o [n] do Jupyter (null = nunca executado). */
  runNumber: number | null;
  createdAt: string;
  updatedAt: string;
};

export const MAX_CELLS_PER_PROJECT = 100;

export const BLOCK_NAME_PATTERN = /^[a-z_][a-z0-9_]{0,39}$/;

export const isValidBlockName = (name: string) => BLOCK_NAME_PATTERN.test(name);

/** Próximo nome livre com o prefixo (resultado_1, resultado_2, …). */
export const nextBlockName = (prefix: string, taken: Iterable<string>) => {
  const used = new Set(taken);
  for (let n = 1; ; n++) if (!used.has(`${prefix}_${n}`)) return `${prefix}_${n}`;
};

export const defaultDashboardWidth = (type: BlockType): DashboardWidth =>
  type === "input" ? 3 : type === "texto" ? 12 : 6;
