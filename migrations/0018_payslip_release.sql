ALTER TABLE "hr_payroll_runs" ADD COLUMN "payslips_released_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "hr_payroll_runs" ADD COLUMN "payslips_released_by" text;--> statement-breakpoint
-- Months already locked or paid before this step existed stay visible to employees.
UPDATE "hr_payroll_runs" SET "payslips_released_at" = coalesce("locked_at", "created_at"), "payslips_released_by" = 'system (released before this step existed)' WHERE "status" IN ('locked', 'paid');