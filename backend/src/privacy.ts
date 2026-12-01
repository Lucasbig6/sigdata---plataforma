/**
 * Proteção de dados pessoais (LGPD) no que sai do servidor para o provedor de IA.
 *
 * A IA escreve o SQL e o banco calcula os números; ela só precisa dos nomes das
 * colunas e de uma amostra para entender o formato. Por isso, colunas que parecem
 * identificar uma pessoa têm o VALOR trocado por um marcador antes de ir ao modelo.
 * O que o usuário vê na tela não muda: a restrição é só sobre o envio ao provedor.
 */
import type { ResultColumn } from "@shared/domain/sources";

export const REDACTED = "[protegido]";

/** Pedaços de nome de coluna (separados por _) que indicam dado pessoal. */
const EXACT_TOKENS = new Set(["cpf", "cns", "rg", "cep", "pai", "mae", "fone", "nome", "email"]);
const PREFIX_TOKENS = [
  "cnpj",
  "pacient",
  "responsavel",
  "telefone",
  "celular",
  "endereco",
  "logradouro",
  "bairro",
  "complem",
  "nascimento",
  "prontuario",
  "passaporte",
];

/** Colunas extras, separadas por vírgula, em SIGDATA_SENSITIVE_COLUMNS (nome exato). */
const extraColumns = () =>
  new Set(
    (process.env.SIGDATA_SENSITIVE_COLUMNS ?? "")
      .split(",")
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean),
  );

export const isSensitiveColumn = (name: string) => {
  const lower = name.toLowerCase();
  if (extraColumns().has(lower)) return true;
  return lower
    .split(/[^a-z0-9]+/)
    .some((token) => EXACT_TOKENS.has(token) || PREFIX_TOKENS.some((prefix) => token.startsWith(prefix)));
};

/** Cópia das linhas com as colunas sensíveis mascaradas e a lista do que foi protegido. */
export const redactForModel = (columns: ResultColumn[], rows: Record<string, unknown>[]) => {
  const protectedColumns = columns.map((column) => column.name).filter(isSensitiveColumn);
  if (protectedColumns.length === 0) return { rows, protectedColumns };
  const masked = rows.map((row) => {
    const copy = { ...row };
    for (const name of protectedColumns) if (name in copy && copy[name] != null) copy[name] = REDACTED;
    return copy;
  });
  return { rows: masked, protectedColumns };
};
