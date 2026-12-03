import { test } from "node:test";
import assert from "node:assert/strict";
import { maskAccount, renderAdviceHtml, renderPayslipHtml } from "./payrollHelpers";
import { renderComplianceTemplate } from "../lib/complianceTemplates";
import { renderLetter } from "../lib/letterHtml";

const view = (to: Parameters<typeof renderAdviceHtml>[0]["to"]) => renderAdviceHtml({
  company: "Acme Private Limited", refNo: "BA/2026-11/001", month: "2026-11", date: "2026-11-22", to,
  rows: [{ srNo: 1, name: "Asha Verma", bankName: "HDFC Bank", accountNo: "50100000000001", ifsc: "HDFC0000001", amountPaise: 8500000 }], totalPaise: 8500000, signed: null,
});

test("bank advice keeps each employee's full account number, bank and IFSC", () => {
  const h = view({ bank: "ICICI Bank", branch: "Sector 18", city: "Noida", debitAccount: "001234567890" });
  assert.match(h, /<td>Asha Verma<\/td><td>HDFC Bank<\/td><td>50100000000001<\/td><td>HDFC0000001<\/td>/);
});

test("bank advice is addressed to the company bank with its IFSC and debit account", () => {
  const h = view({ bank: "ICICI Bank", branch: "Sector 18", city: "Noida", debitAccount: "001234567890", ifsc: "ICIC0000018" });
  assert.match(h, /ICICI Bank<br>Sector 18<br>Noida<br>IFSC: ICIC0000018/);
  assert.match(h, /debit our account number 001234567890/);
  assert.doesNotMatch(view({ bank: "B", branch: "", city: "", debitAccount: "1" }), /IFSC: /);
});

test("account numbers are masked for storage and audit", () => assert.equal(maskAccount("001234567890"), "********7890"));

const LOGO_IMG = /<img src="data:image\/png;base64,[A-Za-z0-9+/=]{100,}" alt="Complynz"/;

test("payslip and bank advice carry the Complynz logo", () => {
  const slip = renderPayslipHtml({
    company: "Acme Private Limited", month: "2026-11", paidDaysX2: 60, calendarDays: 30,
    employee: { name: "Asha Verma", code: "E001", designation: null, department: null, joiningDate: "2025-01-01", panMasked: null, bankName: null, accountMasked: null },
    result: { earnings: [], deductions: [], grossPaidPaise: 0, totalDeductionsPaise: 0, netPayPaise: 0 } as unknown as Parameters<typeof renderPayslipHtml>[0]["result"],
  });
  assert.match(slip, LOGO_IMG);
  assert.match(view({ bank: "ICICI Bank", branch: "Sector 18", city: "Noida", debitAccount: "001234567890" }), LOGO_IMG);
});

test("letters and compliance templates carry the Complynz logo", () => {
  for (const type of ["offer_short", "offer_full", "appointment", "experience", "fnf_statement", "relieving"]) {
    const h = renderLetter({ type, refNo: "CMPZ/HR/T", name: "Asha Verma", issuedAt: null, status: "draft", payload: {} } as unknown as Parameters<typeof renderLetter>[0]);
    assert.match(h, LOGO_IMG, type);
  }
  assert.match(renderComplianceTemplate("posh_ic", {}, { year: "2026" } as unknown as Parameters<typeof renderComplianceTemplate>[2]) ?? "", LOGO_IMG);
});

test("an unsigned bank advice names the chosen signatory under the signature space", () => {
  const base = { company: "Acme Private Limited", refNo: "BA/2026-11/001", month: "2026-11", date: "2026-11-22", to: { bank: "ICICI Bank", branch: "Sector 18", city: "Noida", debitAccount: "001234567890" },
    rows: [{ srNo: 1, name: "Asha Verma", bankName: "HDFC Bank", accountNo: "50100000000001", ifsc: "HDFC0000001", amountPaise: 8500000 }], totalPaise: 8500000, signed: null };
  assert.match(renderAdviceHtml({ ...base, signer: { name: "Ravi Kumar", designation: "Director" } }), /<p>Ravi Kumar<br>Director<br>Authorised signatory<\/p>/);
  assert.match(renderAdviceHtml(base), /<p>Authorised signatory<\/p>/);
});
