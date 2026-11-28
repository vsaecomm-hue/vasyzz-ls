import { test } from "node:test";
import assert from "node:assert/strict";
import { customPeriod, elapsedDays, pctChange, periodFor, previousPeriod } from "../../src/lib/periods.ts";

const today = "2026-11-28"; // Saturday

test("week / month / year periods", () => {
  assert.deepEqual([periodFor("week", today).from, periodFor("week", today).to], ["2026-11-23", "2026-11-29"]);
  assert.deepEqual([periodFor("month", today).from, periodFor("month", today).to], ["2026-11-01", "2026-11-30"]);
  assert.deepEqual([periodFor("month", today, 9).from, periodFor("month", today, 9).to], ["2026-02-01", "2026-02-28"]);
  assert.deepEqual([periodFor("month", today, 11).from], ["2025-12-01"]);
  assert.equal(periodFor("year", today, 1).from, "2025-01-01");
});

test("previous period", () => {
  assert.equal(previousPeriod(periodFor("week", today), today).from, "2026-11-16");
  assert.equal(previousPeriod(periodFor("month", today, 2), today).from, "2026-08-01");
  assert.equal(previousPeriod(periodFor("year", today), today).to, "2025-12-31");
  const c = previousPeriod(customPeriod("2026-11-10", "2026-11-19"), today);
  assert.deepEqual([c.from, c.to], ["2026-10-31", "2026-11-09"]);
});

test("elapsed days and % change", () => {
  assert.equal(elapsedDays(periodFor("month", today), today), 28);
  assert.equal(elapsedDays(periodFor("month", today, 1), today), 31);
  assert.equal(pctChange(110, 100), 10);
  assert.equal(pctChange(5, 0), null);
});
