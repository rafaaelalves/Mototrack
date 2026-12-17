import assert from "node:assert/strict";
import { reportRows, compare, summarize } from "../src/domain/profit.ts";
import { planHistory, scenario } from "../src/domain/shiftPlan.ts";
import { parseShiftData } from "../src/domain/shifts.ts";
import test from "node:test";
test("roteiro de rentabilidade combina turnos, grupos, meta e erro retrospectivo", () => {
  const vehicle = {
    id: "a",
    name: "Moto",
    consumptionMilli: 30000,
    priceMilli: 6000,
    reserveMilli: 100,
  };
  const shifts = [];
  for (let i = 0; i < 7; i++) {
    const localDate =
      i === 6 ? "2026-11-02" : "2026-10-0" + (Math.floor(i / 2) + 1);
    const platform = i % 2 ? "B" : "A";
    const startAt = Date.parse(
      localDate + "T" + (i % 2 ? "15" : "09") + ":00:00",
    );
    shifts.push({
      id: "s" + i,
      vehicle,
      startAt,
      endAt: startAt + (i === 6 ? 7200000 : 3600000),
      localDate,
      localHour: new Date(startAt).getHours(),
      platform,
      region: "Centro",
      station: "",
      deliveries: null,
      grossCents: i === 6 ? 6300 : i % 2 ? 3300 : 2300,
      distanceMeters: 10000,
      confirmed: true,
      costs: [],
      revision: 1,
    });
  }
  const rows = reportRows(
    parseShiftData({ shifts, vehicles: [vehicle], revisions: [] }).shifts,
    [],
    Date.UTC(2026, 11, 17),
  );
  const oct = rows.filter((r) => r.date.startsWith("2026-10"));
  const a = summarize(oct);
  assert.deepEqual([a.margin, a.perHour, a.perKm], [15000, 2500, 250]);
  assert.deepEqual(
    compare(oct, "platform", "perHour").map((g) => g.value),
    [2000, 3000],
  );
  const { rates } = planHistory(oct, "2026-12-17");
  assert.deepEqual(rates, [2500, 2500, 2500]);
  assert.deepEqual(scenario(rates[1], 400, 12500), {
    estimate: 10000,
    required: 500,
    missing: 2500,
  });
  assert.equal(planHistory(rows, "2026-12-17").validation.error, -1000);
});
