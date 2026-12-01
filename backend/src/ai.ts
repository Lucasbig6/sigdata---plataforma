import { createGroq } from "@ai-sdk/groq";
import type { LanguageModel } from "ai";
import { HttpError } from "./http";

/**
 * Único ponto do backend que conhece o provedor de IA. Chat, IA dos blocos e
 * qualquer recurso futuro pedem `aiModel()`; trocar de provedor (ou apontar para
 * um servidor interno, quando o dado não puder sair da infraestrutura) é mexer só aqui.
 */
type Provider = "groq";

const provider = (): Provider => {
  const name = (process.env.AI_PROVIDER || "groq").toLowerCase();
  if (name !== "groq") throw new HttpError(500, `AI_PROVIDER "${name}" não é suportado. Use: groq.`);
  return name;
};

const groqModel = (): LanguageModel => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new HttpError(500, "GROQ_API_KEY não configurada no backend (.env).");
  const baseURL = process.env.GROQ_BASE_URL || undefined;
  return createGroq({ apiKey, baseURL })(process.env.GROQ_MODEL || "qwen/qwen3.8-27b");
};

export const aiModel = (): LanguageModel => {
  switch (provider()) {
    case "groq":
      return groqModel();
  }
};

/** Nome do provedor ativo, para registrar na auditoria. */
export const aiProviderName = () => provider();
