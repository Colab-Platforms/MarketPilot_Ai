-- CreateEnum
CREATE TYPE "PostPlanStatus" AS ENUM ('queued', 'running', 'ready', 'failed');

-- CreateEnum
CREATE TYPE "PlanItemStatus" AS ENUM ('waiting', 'making', 'done', 'failed');

-- CreateTable
CREATE TABLE "planner_setting" (
    "brand_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "enabled_by_user_id" UUID NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "planner_setting_pkey" PRIMARY KEY ("brand_id")
);

-- CreateTable
CREATE TABLE "post_plan" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "requested_by_user_id" UUID NOT NULL,
    "status" "PostPlanStatus" NOT NULL DEFAULT 'queued',
    "lease_until" TIMESTAMP(3),
    "message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "post_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "post_plan_item" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "day" TEXT NOT NULL,
    "time" TEXT NOT NULL,
    "idea_id" UUID NOT NULL,
    "status" "PlanItemStatus" NOT NULL DEFAULT 'waiting',
    "generation_id" UUID,
    "post_id" UUID,
    "message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_plan_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "planner_setting_workspace_id_idx" ON "planner_setting"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "planner_setting_brand_id_workspace_id_key" ON "planner_setting"("brand_id", "workspace_id");

-- CreateIndex
CREATE INDEX "post_plan_brand_id_created_at_idx" ON "post_plan"("brand_id", "created_at");

-- CreateIndex
CREATE INDEX "post_plan_status_lease_until_idx" ON "post_plan"("status", "lease_until");

-- CreateIndex
CREATE INDEX "post_plan_workspace_id_idx" ON "post_plan"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "post_plan_id_workspace_id_key" ON "post_plan"("id", "workspace_id");

-- CreateIndex
CREATE INDEX "post_plan_item_workspace_id_idx" ON "post_plan_item"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "post_plan_item_plan_id_position_key" ON "post_plan_item"("plan_id", "position");

-- AddForeignKey
ALTER TABLE "planner_setting" ADD CONSTRAINT "planner_setting_brand_id_workspace_id_fkey" FOREIGN KEY ("brand_id", "workspace_id") REFERENCES "brand"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_plan" ADD CONSTRAINT "post_plan_brand_id_workspace_id_fkey" FOREIGN KEY ("brand_id", "workspace_id") REFERENCES "brand"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_plan_item" ADD CONSTRAINT "post_plan_item_plan_id_workspace_id_fkey" FOREIGN KEY ("plan_id", "workspace_id") REFERENCES "post_plan"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Hand-written: one unfinished plan per brand, so a double click cannot pay for two.
CREATE UNIQUE INDEX "post_plan_one_open_per_brand" ON "post_plan"("brand_id") WHERE "status" IN ('queued', 'running');

-- Hand-written: row-level security, same policy as every tenant table (see onboarding_foundation).
ALTER TABLE "planner_setting" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "planner_setting" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "planner_setting"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE "post_plan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_plan" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "post_plan"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE "post_plan_item" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_plan_item" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "post_plan_item"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

