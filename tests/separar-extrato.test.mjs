import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parseNubankAccountCsv } from "../src/domain/nubankCsv.ts";

test("APK anterior: cópia local retira as linhas 17 e 18 e não sobrescreve arquivos", t => {
  const dir = mkdtempSync(join(tmpdir(), "mototrack-"));
  t.after(() => rmSync(dir, { recursive:true, force:true }));
  const original = readFileSync(new URL("./fixtures/qa-dezembro.csv", import.meta.url), "utf8");
  const input = join(dir, "teste dezembro.csv");
  const output = join(dir, "teste dezembro-sem-conflitos.csv");
  writeFileSync(input, original);
  const run = () => spawnSync(process.execPath,
    ["--experimental-strip-types","scripts/separar-extrato.mjs",input], {encoding:"utf8"});
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /linhas 17, 18/);
  assert.doesNotMatch(result.stdout, /qa-dez|Posto/);
  const rows = parseNubankAccountCsv(readFileSync(output,"utf8"));
  assert.equal(rows.length, 15);
  assert.ok(rows.every(row => row.sourceId !== "qa-dez-01"));
  writeFileSync(output, "existente");
  assert.equal(run().status, 1);
  assert.equal(readFileSync(output,"utf8"), "existente");
  assert.equal(readFileSync(input,"utf8"), original);
});
