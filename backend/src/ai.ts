import { createGroq } from "@ai-sdk/groq";
import type { LanguageModel } from "ai";
import { HttpError } from "./http";

/**
 * Único ponto do backend que conhece o provedor de IA. Chat, IA dos blocos e
 * qualquer recurso futuro pedem `aiModel()`; trocar de provedor (ou apontar para
 * um servidor interno, quando o dado não puder sair da infraestrutura) é mexer só aqui.
 */
const PROVIDERS = ["groq", "anthropic"] as const;
type Provider = (typeof PROVIDERS)[number];

const provider = (): Provider => {
  const name = (process.env.AI_PROVIDER || "groq").toLowerCase();
  if (!(PROVIDERS as readonly string[]).includes(name)) {
    throw new HttpError(500, `AI_PROVIDER "${name}" não é suportado. Use: ${PROVIDERS.join(", ")}.`);
  }
  return name as Provider;
};

const groqModel = (): LanguageModel => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new HttpError(500, "GROQ_API_KEY não configurada no backend (.env).");
  const baseURL = process.env.GROQ_BASE_URL || undefined;
  return createGroq({ apiKey, baseURL })(process.env.GROQ_MODEL || "qwen/qwen3.8-27b");
};

// carregado só quando o provedor é usado: quem fica na Groq não precisa do pacote instalado
const anthropicModel = async (): Promise<LanguageModel> => {
  const { createAnthropic } = await import("@ai-sdk/anthropic");
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new HttpError(500, "ANTHROPIC_API_KEY não configurada no backend (.env).");
  const baseURL = process.env.ANTHROPIC_BASE_URL || undefined;
  // o pacote traz uma revisão um pouco mais nova de @ai-sdk/provider que a do `ai`; o contrato é o mesmo
  return createAnthropic({ apiKey, baseURL })(process.env.ANTHROPIC_MODEL || "claude-haiku-5-5") as LanguageModel;
};

export const aiModel = async (): Promise<LanguageModel> => {
  switch (provider()) {
    case "groq":
      return groqModel();
    case "anthropic":
      return anthropicModel();
  }
};

/** Nome do provedor ativo, para registrar na auditoria. */
export const aiProviderName = () => provider();

/**
 * Limite de tokens de saída do chat. A Groq, neste plano, rejeita requisições sem
 * um limite curto (OTPM de 1000/min); o Claude não tem essa restrição e precisa de
 * mais espaço para explicar uma análise. `AI_MAX_OUTPUT_TOKENS` vale para qualquer provedor.
 */
export const aiMaxOutputTokens = () => {
  const configured = Number(process.env.AI_MAX_OUTPUT_TOKENS);
  if (configured > 0) return configured;
  if (provider() === "anthropic") return 4096;
  return Number(process.env.GROQ_MAX_OUTPUT_TOKENS) || 900;
};
