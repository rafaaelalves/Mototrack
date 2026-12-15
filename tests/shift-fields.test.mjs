import assert from "node:assert/strict";
import test from "node:test";
import { units, decimal, localDay } from "../src/ui/shifts/fields.ts";

test("turnos distinguem campos vazios, zero e decimais exatos", () => {
  assert.equal(units("", 3), null);
  assert.equal(units("0", 3), 0);
  assert.equal(units("23,456", 3), 23456);
  assert.equal(units("0.29", 2), 29);
  assert.equal(units(",005", 3), 5);
  for (const value of ["-1", "1,555", "12.34,55", "30abc", ".", "1e2"])
    assert.throws(() => units(value, 2));
  assert.throws(() => units("1,2", 0));
  assert.equal(decimal(23456, 3), "23,456");
  assert.equal(decimal(null, 2), "");
});
test("a virada de dia respeita a data local do início", () => {
  assert.equal(localDay(new Date(2026, 4, 31, 23, 59)), "2026-05-31");
});
