// Utilitário local para o APK anterior. Nunca modifica nem transmite o arquivo de entrada.
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { parse } from "node:path";
import { inspectNubankAccountCsv, parseCsvRecords, parseNubankAccountCsv } from "../src/domain/nubankCsv.ts";

function separate(path) {
  if (!path || !/\.csv$/i.test(path)) throw new Error("Informe o caminho de um arquivo CSV.");
  if (statSync(path).size > 8 * 1024 * 1024) throw new Error("CSV acima de 8 MB.");
  const csv = readFileSync(path, "utf8");
  const { rows, conflicts } = inspectNubankAccountCsv(csv);
  if (!conflicts.length) return console.log("Sem conflitos internos. Use o original.");
  const excluded = new Set();
  for (const group of conflicts) {
    const lines = group.flatMap(v => v.lines).sort((a,b) => a-b);
    for (const line of lines) excluded.add(line);
    console.log("Mesmo identificador nas linhas", lines.join(", "));
  }
  if (!rows.length) return console.log("Todas as linhas exigem conferência. Nenhum arquivo criado.");
  const output = parseCsvRecords(csv).filter(r => !excluded.has(r.line))
    .map(r => r.fields.map(value => '"' + value.replaceAll('"','""') + '"').join(","))
    .join("\r\n") + "\r\n";
  if (JSON.stringify(parseNubankAccountCsv(output)) !== JSON.stringify(rows)) {
    throw new Error("Falha na conferência da cópia. Nenhum arquivo criado.");
  }
  const { ext } = parse(path);
  writeFileSync(path.slice(0,-ext.length) + "-sem-conflitos.csv", output, { flag:"wx", mode:0o600 });
  console.log("Cópia criada ao lado do original com", rows.length, "movimentações distintas. Confira as linhas indicadas no original.");
}

try { separate(process.argv[2]); }
catch (error) {
  console.error(error.code === "EEXIST" ? "A cópia já existe. Nenhum arquivo substituído." :
    error.code ? "Erro de arquivo: " + error.code : error.message);
  process.exitCode = 1;
}
