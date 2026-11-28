import { test } from "node:test";
import assert from "node:assert/strict";
import { habitStats } from "../../src/lib/habits.ts";

const counts = (days: string[]) => new Map(days.map((d) => [d, 1]));
const daily = { frequency: "daily" as const, target_count: 1, days_of_week: null, created_on: "2026-11-01" };

test("daily streak counts consecutive days, today pending does not break it", () => {
  const s = habitStats(daily, counts(["2026-11-25", "2026-11-26", "2026-11-27"]), "2026-11-28");
  assert.equal(s.current, 3);
  assert.equal(s.doneToday, false);
  const s2 = habitStats(daily, counts(["2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28"]), "2026-11-28");
  assert.equal(s2.current, 4);
});

test("a missed past day breaks the streak; best streak is kept", () => {
  const s = habitStats(daily, counts(["2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-26", "2026-11-27"]), "2026-11-28");
  assert.equal(s.current, 2);
  assert.equal(s.best, 4);
});

test("only scheduled weekdays count (Mon/Wed/Fri)", () => {
  // 2026-11-23 Mon, 25 Wed, 27 Fri, 28 Sat (not scheduled)
  const h = { ...daily, days_of_week: [1, 3, 5] };
  const s = habitStats(h, counts(["2026-11-23", "2026-11-25", "2026-11-27"]), "2026-11-28");
  assert.equal(s.current, 3);
  assert.equal(s.scheduledToday, false);
});

test("consistency over the last 30 days excludes today", () => {
  const s = habitStats({ ...daily, created_on: "2026-11-18" }, counts(["2026-11-18", "2026-11-20", "2026-11-22", "2026-11-24", "2026-11-26"]), "2026-11-28");
  assert.equal(s.consistency, 50); // 5 of 10 past days
});

test("weekly habit: 3×/week target, consecutive weeks", () => {
  const h = { frequency: "weekly" as const, target_count: 3, days_of_week: null, created_on: "2026-11-02" };
  const c = new Map([["2026-11-09", 1], ["2026-11-10", 1], ["2026-11-11", 1], ["2026-11-16", 2], ["2026-11-18", 1], ["2026-11-24", 1]]);
  const s = habitStats(h, c, "2026-11-28");
  assert.equal(s.current, 2); // weeks of 9th and 16th met; current week (23rd) not yet
  assert.equal(s.best, 2);
});
