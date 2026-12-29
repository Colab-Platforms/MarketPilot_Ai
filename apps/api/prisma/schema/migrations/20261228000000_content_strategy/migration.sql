CREATE TYPE "StrategyStatus" AS ENUM ('generating', 'failed', 'draft', 'approved', 'superseded');

CREATE TABLE "brand_strategy" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "status" "StrategyStatus" NOT NULL DEFAULT 'generating',
    "intake" JSONB NOT NULL,
    "document" JSONB,
    "estimated_credits" INTEGER NOT NULL DEFAULT 0,
    "lease_until" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "message" TEXT,
    "idempotency_key" TEXT NOT NULL,
    "created_by_user_id" UUID NOT NULL,
    "approved_by_user_id" UUID,
    "approved_at" TIMESTAMP(3),
    "model" TEXT,
    "prompt_version" TEXT,
    "cost_usd" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "brand_strategy_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "brand_strategy_brand_id_workspace_id_fkey" FOREIGN KEY ("brand_id", "workspace_id") REFERENCES "brand"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "brand_strategy_brand_id_version_key" ON "brand_strategy"("brand_id", "version");
CREATE UNIQUE INDEX "brand_strategy_workspace_id_idempotency_key_key" ON "brand_strategy"("workspace_id", "idempotency_key");
CREATE INDEX "brand_strategy_status_lease_until_idx" ON "brand_strategy"("status", "lease_until");
CREATE INDEX "brand_strategy_workspace_id_idx" ON "brand_strategy"("workspace_id");

-- One strategy in force and one being worked on, per brand.
CREATE UNIQUE INDEX "brand_strategy_one_approved" ON "brand_strategy"("brand_id") WHERE "status" = 'approved';
CREATE UNIQUE INDEX "brand_strategy_one_open" ON "brand_strategy"("brand_id") WHERE "status" IN ('generating', 'failed', 'draft');

ALTER TABLE "brand_strategy" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "brand_strategy" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "brand_strategy"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE "daily_idea" ADD COLUMN "pillar_key" TEXT,
  ADD COLUMN "pillar_name" TEXT,
  ADD COLUMN "planned" BOOLEAN NOT NULL DEFAULT false;
