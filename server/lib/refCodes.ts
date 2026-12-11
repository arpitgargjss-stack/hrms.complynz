import { sql } from "drizzle-orm";
import { db } from "../db";
import { letterRef, lowestFreeSeq } from "../../shared/hr/misc";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Allocates the next CMPZ/HR/<year>/<seq> reference inside the caller's transaction.
 * There is no counter: the number is the lowest one not used by any letter of that year, so a number freed when a
 * dropped candidate is removed is given out again. The advisory lock serialises allocation, and the unique index on
 * ref_no is the last guard against a duplicate.
 */
export async function allocLetterRef(tx: Tx, year: number): Promise<string> {
  await tx.execute(sql`select pg_advisory_xact_lock(7101)`);
  const res = await tx.execute(sql`select cast(split_part(ref_no, '/', 4) as integer) as n from hr_letters where ref_no ~ ${`^CMPZ/HR/${year}/[0-9]+$`}`);
  return letterRef(year, lowestFreeSeq((res.rows as { n: number | string }[]).map((r) => Number(r.n))));
}

/**
 * Employee codes printed on open offers (not withdrawn) of candidates who have not joined yet, other than `exceptCandidateId`.
 * New codes skip these, so two candidates never hold the same code. Removing a candidate deletes their letters, which frees the code.
 */
export async function reservedEmployeeCodes(exceptCandidateId?: string): Promise<string[]> {
  const res = await db.execute(sql`select distinct upper(trim(l.payload->>'employeeCode')) as code from hr_letters l join hr_candidates c on c.id = l.candidate_id
    where l.type in ('offer_full', 'offer_short') and l.status <> 'void' and c.status <> 'joined' and l.employee_id is null
    and coalesce(l.payload->>'employeeCode', '') <> ''${exceptCandidateId ? sql` and c.id <> ${exceptCandidateId}` : sql``}`);
  return (res.rows as { code: string }[]).map((r) => r.code);
}
