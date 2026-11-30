/**
 * People a payroll run has missed since it was built: someone who joined (or was added) later, or whose salary
 * record was added or changed after the build. A draft picks them up on Recompute; a locked run needs unlocking.
 */
export type DriftEmployee = { id: string; code: string; fullName: string; joiningDate: string; status: string; lastWorkingDay: string | null; createdAt: Date | string };
export type DriftComp = { employeeId: string; effectiveFrom: string; createdAt: Date | string };
export type DriftRow = { employeeId: string; code: string; name: string; joiningDate: string; reason: "not_in_run" | "salary_changed"; message: string };

const monthEnd = (m: string) => { const [y, mo] = m.split("-").map(Number); return `${m}-${String(new Date(Date.UTC(y, mo, 0)).getUTCDate()).padStart(2, "0")}`; };
const ms = (d: Date | string) => new Date(d).getTime();

/** Same rule the run uses to decide who belongs to a month. */
export function employedInMonth(e: Pick<DriftEmployee, "joiningDate" | "status" | "lastWorkingDay">, month: string): boolean {
  return e.joiningDate <= monthEnd(month) && (e.status !== "exited" || (e.lastWorkingDay != null && e.lastWorkingDay >= `${month}-01`));
}

export function payrollDrift(input: { month: string; builtAt: string | null | undefined; employees: DriftEmployee[]; inRun: Set<string>; comps: DriftComp[] }): DriftRow[] {
  const end = monthEnd(input.month);
  const built = input.builtAt ? ms(input.builtAt) : null;
  const out: DriftRow[] = [];
  for (const e of input.employees) {
    if (!employedInMonth(e, input.month)) continue;
    const base = { employeeId: e.id, code: e.code, name: e.fullName, joiningDate: e.joiningDate };
    if (!input.inRun.has(e.id)) {
      out.push({ ...base, reason: "not_in_run", message: e.joiningDate >= `${input.month}-01` ? `Joined ${e.joiningDate}, not in this run yet` : "Not in this run yet" });
      continue;
    }
    if (built != null && input.comps.some((c) => c.employeeId === e.id && c.effectiveFrom <= end && ms(c.createdAt) > built)) {
      out.push({ ...base, reason: "salary_changed", message: "Salary record added or changed after this run was built" });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name) || a.code.localeCompare(b.code));
}
