ALTER TABLE "notebook_cells" ADD COLUMN "ran_sql" text;--> statement-breakpoint
UPDATE "notebook_cells" SET "ran_sql" = "sql" WHERE "result_id" IS NOT NULL;
