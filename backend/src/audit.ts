import { randomUUID } from "node:crypto";
import { db, schema } from "./db";

type Entry = {
  userId: string;
  action: "consulta" | "envio_ia";
  projectId?: string | null;
  sourceId?: string | null;
  detail?: Record<string, unknown>;
};

/** Registra na trilha de auditoria. Nunca derruba a operação que está sendo auditada. */
export const audit = async (entry: Entry) => {
  try {
    await db.insert(schema.auditLog).values({
      id: randomUUID(),
      userId: entry.userId,
      action: entry.action,
      projectId: entry.projectId ?? null,
      sourceId: entry.sourceId ?? null,
      detail: entry.detail ?? {},
    });
  } catch (error) {
    console.error("[sigdata] falha ao registrar auditoria", error);
  }
};
