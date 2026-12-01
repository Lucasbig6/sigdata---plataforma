ALTER TABLE "notebook_cells" ADD COLUMN "type" text DEFAULT 'sql' NOT NULL;--> statement-breakpoint
ALTER TABLE "notebook_cells" ADD COLUMN "name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "notebook_cells" ADD COLUMN "config" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "notebook_cells" ADD COLUMN "layout" jsonb;--> statement-breakpoint
-- Células SQL que já existiam ganham nome de variável (resultado_1, resultado_2, … por projeto).
UPDATE "notebook_cells" AS c SET "name" = 'resultado_' || n.rn
FROM (SELECT "id", row_number() OVER (PARTITION BY "project_id" ORDER BY "created_at") AS rn FROM "notebook_cells") AS n
WHERE c."id" = n."id";
