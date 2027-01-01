import test from "node:test";
import assert from "node:assert/strict";
import { addDays, emptyPlan, monthWeeks, reviseHabits, tasksForDate, validDate } from "../src/lib/personal-plan.ts";

test("calendar dates and month weeks respect boundaries", () => {
  assert.equal(validDate("2027-02-29"), false);
  assert.equal(validDate("2028-02-29"), true);
  assert.equal(addDays("2027-12-31", 1), "2028-01-01");
  for (let m = 0; m < 12; m++) {
    const weeks = monthWeeks(2027, m);
    for (let i = 1; i < weeks.length; i++) assert.equal(addDays(weeks[i - 1].end, 1), weeks[i].start);
    assert.ok(weeks.every(w => w.start.slice(0, 7) === w.end.slice(0, 7)));
  }
});

test("daily tasks include habits, weekly focus and extras with persistent checks", () => {
  const p = emptyPlan(2027);
  p.routines = [{ id: "write", title: "Escrever", days: [5] }];
  p.months[0].steps = ["Revisar", "Organizar"];
  p.extras = [{ id: "one", date: "2027-01-01", title: "Ação" }];
  const before = tasksForDate(p, "2027-01-01");
  assert.equal(before.length, 3);
  p.checks[before[0].id] = "2027-01-01T12:00:00Z";
  p.overrides[before[1].id] = { title: "Novo título" };
  assert.equal(tasksForDate(p, "2027-01-01")[0].done, true);
  assert.equal(tasksForDate(p, "2027-01-01")[1].title, "Novo título");
  assert.deepEqual(tasksForDate(p, "2028-01-01"), []);
});

test("changing a habit preserves past occurrences", () => {
  const p = emptyPlan(2027);
  p.routines = [{ id: "write", title: "Escrever", days: [0, 1, 2, 3, 4, 5, 6] }];
  const next = reviseHabits(p, [{ id: "write", title: "Diário", days: [0, 1, 2, 3, 4, 5, 6] }], "2027-02-01", () => "new");
  assert.equal(tasksForDate(next, "2027-01-31")[0].title, "Escrever");
  assert.equal(tasksForDate(next, "2027-02-01")[0].title, "Diário");
});
