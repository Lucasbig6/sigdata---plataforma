import {
  convertToModelMessages,
  generateId,
  isStepCount,
  jsonSchema,
  streamText,
  tool,
  type JSONSchema7,
  type ToolSet,
  type UIMessage,
} from "ai";
import { Hono } from "hono";
import { aiModel } from "../ai";
import { describeCellsForPrompt } from "../cells";
import { buildSystemPrompt, loadActiveSource, persistConversation, serverTools } from "../chat";
import { sanitizeMessages } from "../extract-file";
import { errorResponse, HttpError, requireUser } from "../http";
import { getProject } from "../projects";

// Limite de saída por minuto (OTPM) da Groq neste plano é 1000 tokens;
// sem max_tokens a API estima a saída e rejeita a requisição ("Request too large").
const MAX_OUTPUT_TOKENS = Number(process.env.GROQ_MAX_OUTPUT_TOKENS) || 900;

// consulta → (correção) → visualização/edição → resposta
const MAX_STEPS = 8;

type FrontendToolDefs = Record<string, { description?: string; parameters: JSONSchema7 }>;

/**
 * Ferramentas registradas no navegador (Assistant UI, ex.: create_visualization):
 * o modelo pode chamá-las, mas a execução acontece no cliente (sem `execute`).
 */
const frontendTools = (defs: FrontendToolDefs): ToolSet =>
  Object.fromEntries(
    Object.entries(defs).map(([name, def]) => [
      name,
      tool({ description: def.description, inputSchema: jsonSchema(def.parameters) }),
    ]),
  );

export const chatRoutes = new Hono();

chatRoutes.post("/", async (c) => {
  try {
    const req = c.req.raw;
    const user = await requireUser(req.headers);

    const { messages, system, tools, projectId } = (await req.json()) as {
      messages: UIMessage[];
      system?: string;
      tools?: FrontendToolDefs;
      projectId?: string;
    };

    if (!projectId) throw new HttpError(400, "projectId é obrigatório.");
    if (!Array.isArray(messages)) throw new HttpError(400, "messages inválido.");
    const project = await getProject(user.id, projectId);
    const source = await loadActiveSource(project.sourceId);

    const aiTools = {
      ...frontendTools(tools ?? {}),
      ...serverTools({ userId: user.id, projectId: project.id, source }),
    };
    const safeMessages = await sanitizeMessages(messages);

    const result = streamText({
      abortSignal: req.signal,
      model: aiModel(),
      messages: await convertToModelMessages(safeMessages, { tools: aiTools }),
      system: [buildSystemPrompt(source, source ? await describeCellsForPrompt(project.id) : ""), system]
        .filter(Boolean)
        .join("\n\n"),
      tools: aiTools,
      stopWhen: isStepCount(MAX_STEPS),
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      maxRetries: 1,
    });

    return result.toUIMessageStreamResponse({
      originalMessages: messages,
      generateMessageId: generateId,
      sendReasoning: true,
      onEnd: async ({ messages: finalMessages }) => {
        try {
          await persistConversation(project.id, finalMessages);
        } catch (error) {
          console.error("[sigdata] falha ao salvar conversa", error);
        }
      },
      onError: (error) => (error instanceof Error ? error.message : String(error)),
    });
  } catch (error) {
    return errorResponse(error);
  }
});
