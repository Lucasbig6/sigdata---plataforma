import "./setup";
import assert from "node:assert/strict";
import { test } from "node:test";
import { isSensitiveColumn, REDACTED, redactForModel } from "../src/privacy";

test("reconhece colunas de dado pessoal pelo nome", () => {
  for (const name of ["cpf", "nm_pacient", "nu_cns", "co_logradouro_residencia", "dt_nascimento", "NU_TELEFONE", "nome_mae"]) {
    assert.equal(isSensitiveColumn(name), true, name);
  }
});

test("não mascara colunas analíticas parecidas", () => {
  for (const name of ["pais", "nm_unidade", "tp_zona_residencia", "st_diabetes", "dt_encerramento", "regiao"]) {
    assert.equal(isSensitiveColumn(name), false, name);
  }
});

test("mascara só o valor das colunas sensíveis e não altera a entrada", () => {
  const columns = [
    { name: "nm_pacient", dbType: "VARCHAR", kind: "texto" as const },
    { name: "total", dbType: "BIGINT", kind: "numero" as const },
  ];
  const rows = [{ nm_pacient: "Maria", total: 3 }];
  const out = redactForModel(columns, rows);
  assert.deepEqual(out.rows, [{ nm_pacient: REDACTED, total: 3 }]);
  assert.deepEqual(out.protectedColumns, ["nm_pacient"]);
  assert.equal(rows[0].nm_pacient, "Maria");
});
