import { test } from "node:test";
import assert from "node:assert/strict";
import { payrollDrift } from "./payrollDrift";

const emp = (id: string, joiningDate: string, extra: Partial<{ status: string; lastWorkingDay: string | null }> = {}) =>
  ({ id, code: id.toUpperCase(), fullName: id, joiningDate, status: "active", lastWorkingDay: null, createdAt: "2026-11-01T00:00:00Z", ...extra });

test("a mid-month joiner who is not in the run is flagged", () => {
  const rows = payrollDrift({ month: "2026-11", builtAt: "2026-11-10T00:00:00Z", employees: [emp("a", "2025-01-01"), emp("shayak", "2026-11-16")], inRun: new Set(["a"]), comps: [] });
  assert.deepEqual(rows.map((r) => [r.employeeId, r.reason, r.message]), [["shayak", "not_in_run", "Joined 2026-11-16, not in this run yet"]]);
});

test("people joining after the month, and people who left before it, are ignored", () => {
  const rows = payrollDrift({ month: "2026-11", builtAt: "2026-11-10T00:00:00Z", employees: [emp("dec", "2026-12-01"), emp("left", "2025-01-01", { status: "exited", lastWorkingDay: "2026-10-31" })], inRun: new Set(), comps: [] });
  assert.equal(rows.length, 0);
});

test("a salary record added after the build is flagged, an older one is not", () => {
  const comps = [{ employeeId: "a", effectiveFrom: "2026-11-16", createdAt: "2026-11-20T00:00:00Z" }, { employeeId: "b", effectiveFrom: "2026-01-01", createdAt: "2026-01-02T00:00:00Z" }, { employeeId: "c", effectiveFrom: "2026-12-01", createdAt: "2026-11-25T00:00:00Z" }];
  const rows = payrollDrift({ month: "2026-11", builtAt: "2026-11-10T00:00:00Z", employees: [emp("a", "2026-11-16"), emp("b", "2025-01-01"), emp("c", "2025-01-01")], inRun: new Set(["a", "b", "c"]), comps });
  assert.deepEqual(rows.map((r) => [r.employeeId, r.reason]), [["a", "salary_changed"]]);
});
