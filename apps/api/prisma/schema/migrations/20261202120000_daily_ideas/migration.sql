-- CreateEnum
CREATE TYPE "IdeaKind" AS ENUM ('post', 'reel');

-- CreateEnum
CREATE TYPE "IdeaBatchStatus" AS ENUM ('queued', 'running', 'ready', 'failed');

-- CreateEnum
CREATE TYPE "DailyIdeaStatus" AS ENUM ('new', 'used', 'dismissed');

-- CreateTable
CREATE TABLE "idea_batch" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "kind" "IdeaKind" NOT NULL,
    "status" "IdeaBatchStatus" NOT NULL DEFAULT 'queued',
    "lease_until" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "inputs" JSONB NOT NULL DEFAULT '{}',
    "model" TEXT,
    "prompt_version" TEXT,
    "prompt_tokens" INTEGER NOT NULL DEFAULT 0,
    "completion_tokens" INTEGER NOT NULL DEFAULT 0,
    "cost_usd" DOUBLE PRECISION,
    "message" TEXT,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "idea_batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_idea" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "product_id" UUID,
    "product_name" TEXT,
    "title" TEXT NOT NULL,
    "hook" TEXT NOT NULL,
    "why_now" JSONB NOT NULL,
    "format" TEXT NOT NULL,
    "prefill" JSONB NOT NULL,
    "status" "DailyIdeaStatus" NOT NULL DEFAULT 'new',
    "used_at" TIMESTAMP(3),
    "generation_id" UUID,
    "reel_project_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_idea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idea_batch_status_lease_until_idx" ON "idea_batch"("status", "lease_until");

-- CreateIndex
CREATE INDEX "idea_batch_workspace_id_idx" ON "idea_batch"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "idea_batch_id_workspace_id_key" ON "idea_batch"("id", "workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "idea_batch_brand_id_day_kind_key" ON "idea_batch"("brand_id", "day", "kind");

-- CreateIndex
CREATE INDEX "daily_idea_workspace_id_idx" ON "daily_idea"("workspace_id");

-- CreateIndex
CREATE INDEX "daily_idea_product_id_idx" ON "daily_idea"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "daily_idea_batch_id_position_key" ON "daily_idea"("batch_id", "position");

-- AddForeignKey
ALTER TABLE "idea_batch" ADD CONSTRAINT "idea_batch_brand_id_workspace_id_fkey" FOREIGN KEY ("brand_id", "workspace_id") REFERENCES "brand"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_idea" ADD CONSTRAINT "daily_idea_batch_id_workspace_id_fkey" FOREIGN KEY ("batch_id", "workspace_id") REFERENCES "idea_batch"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: row-level security, same policy as every tenant table (see onboarding_foundation).
ALTER TABLE "idea_batch" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "idea_batch" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "idea_batch"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE "daily_idea" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "daily_idea" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "daily_idea"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);