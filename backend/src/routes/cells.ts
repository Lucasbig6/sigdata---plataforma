import { Hono } from "hono";
import { z } from "zod";
import { BLOCK_TYPES, DASHBOARD_WIDTHS, INPUT_KINDS, type DashboardWidth } from "@shared/domain/cells";
import { WIDGET_KINDS, type WidgetKind } from "@shared/panel";
import { aiForCell, createCell, deleteCell, listCells, reorderCells, runCell, updateCell } from "../cells";
import { handle, parseBody } from "../http";
import { getProject } from "../projects";

/**
 * Blocos do notebook de um projeto (/api/projects/:id/cells). Qualquer perfil
 * usa: SQL só de leitura, só no dataset ativo, como o agente.
 */
export const cellsRoutes = new Hono();

type Params = { id: string };
type CellParams = Params & { cellId: string };

const configSchema = z
  .object({
    markdown: z.string().max(20_000),
    fromBlockId: z.string().max(100).nullable(),
    kind: z.enum(WIDGET_KINDS as [WidgetKind, ...WidgetKind[]]),
    x: z.string().max(200),
    y: z.string().max(200),
    inputKind: z.enum(INPUT_KINDS),
    label: z.string().max(120),
    value: z.string().max(500),
    options: z.array(z.string().max(200)).max(500),
    column: z.string().max(200).nullable(),
  })
  .partial();

const layoutSchema = z
  .object({
    visible: z.boolean(),
    w: z
      .number()
      .refine((w) => (DASHBOARD_WIDTHS as readonly number[]).includes(w), "Largura inválida.")
      .transform((w) => w as DashboardWidth),
    order: z.number().int().min(0).max(10_000),
  })
  .nullable();

cellsRoutes.get(
  "/",
  handle<Params>(async ({ user, params }) => listCells((await getProject(user.id, params.id)).id)),
);

cellsRoutes.post(
  "/",
  handle<Params>(async ({ req, user, params }) => {
    const project = await getProject(user.id, params.id);
    const body = await parseBody(
      req,
      z.object({
        type: z.enum(BLOCK_TYPES).default("sql"),
        afterMessageId: z.string().max(200).nullable().default(null),
        sql: z.string().max(20_000).default(""),
        title: z.string().max(160).default(""),
        config: configSchema.optional(),
      }),
    );
    return createCell(project.id, body);
  }),
);

/** Nova ordem/posição de vários blocos de uma vez. */
cellsRoutes.post(
  "/reorder",
  handle<Params>(async ({ req, user, params }) => {
    const project = await getProject(user.id, params.id);
    const { items } = await parseBody(
      req,
      z.object({
        items: z
          .array(
            z.object({
              id: z.string().max(100),
              afterMessageId: z.string().max(200).nullable(),
              position: z.number().int().min(0).max(10_000),
            }),
          )
          .max(200),
      }),
    );
    return reorderCells(project.id, items);
  }),
);

cellsRoutes.patch(
  "/:cellId",
  handle<CellParams>(async ({ req, user, params }) => {
    const project = await getProject(user.id, params.id);
    const body = await parseBody(
      req,
      z.object({
        sql: z.string().max(20_000).optional(),
        title: z.string().max(160).optional(),
        name: z.string().max(40).optional(),
        config: configSchema.optional(),
        layout: layoutSchema.optional(),
      }),
    );
    return updateCell(project.id, params.cellId, body);
  }),
);

cellsRoutes.delete(
  "/:cellId",
  handle<CellParams>(async ({ user, params }) => {
    await deleteCell((await getProject(user.id, params.id)).id, params.cellId);
    return { ok: true };
  }),
);

cellsRoutes.post(
  "/:cellId/run",
  handle<CellParams>(async ({ user, params }) =>
    runCell(user.id, await getProject(user.id, params.id), params.cellId),
  ),
);

/** IA do bloco: devolve um SQL sugerido (editar a partir de um pedido, ou corrigir um erro). */
cellsRoutes.post(
  "/:cellId/ai",
  handle<CellParams>(async ({ req, user, params }) => {
    const project = await getProject(user.id, params.id);
    const body = await parseBody(
      req,
      z.object({
        mode: z.enum(["editar", "corrigir"]),
        instruction: z.string().max(1_000).default(""),
        error: z.string().max(2_000).default(""),
      }),
    );
    if (body.mode === "editar" && !body.instruction.trim()) {
      return Response.json({ error: "Descreva o que a IA deve fazer." }, { status: 400 });
    }
    return aiForCell(project, params.cellId, body);
  }),
);
