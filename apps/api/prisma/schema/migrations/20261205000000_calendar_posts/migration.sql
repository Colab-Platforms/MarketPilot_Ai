-- CreateEnum
CREATE TYPE "PostPlatform" AS ENUM ('instagram', 'facebook');

-- CreateEnum
CREATE TYPE "PostFormat" AS ENUM ('image', 'carousel', 'reel');

-- CreateEnum
CREATE TYPE "PostApproval" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "PostTargetStatus" AS ENUM ('waiting', 'publishing', 'verifying', 'retry_wait', 'published', 'failed', 'missed', 'cancelled');

-- CreateEnum
CREATE TYPE "PostSource" AS ENUM ('manual', 'studio', 'reel', 'idea', 'copilot', 'planner');

-- CreateTable
CREATE TABLE "post" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "created_by_user_id" UUID NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "format" "PostFormat" NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "caption" TEXT NOT NULL DEFAULT '',
    "hashtags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "link_url" TEXT,
    "first_comment" TEXT,
    "scheduled_at" TIMESTAMP(3),
    "time_zone" TEXT NOT NULL,
    "approval" "PostApproval" NOT NULL DEFAULT 'pending',
    "approved_by_user_id" UUID,
    "approved_at" TIMESTAMP(3),
    "approved_version" INTEGER,
    "rejection_note" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "source" "PostSource" NOT NULL DEFAULT 'manual',
    "source_id" UUID,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "post_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "post_media" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "post_id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "post_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "post_target" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "post_id" UUID NOT NULL,
    "platform" "PostPlatform" NOT NULL,
    "caption_override" TEXT,
    "options" JSONB NOT NULL DEFAULT '{}',
    "status" "PostTargetStatus" NOT NULL DEFAULT 'waiting',
    "due_at" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lease_until" TIMESTAMP(3),
    "container_id" TEXT,
    "platform_post_id" TEXT,
    "permalink" TEXT,
    "published_at" TIMESTAMP(3),
    "error_code" TEXT,
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "post_target_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "post_event" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "post_id" UUID NOT NULL,
    "actor_user_id" UUID,
    "type" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "detail" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "post_brand_id_scheduled_at_idx" ON "post"("brand_id", "scheduled_at");

-- CreateIndex
CREATE INDEX "post_workspace_id_approval_idx" ON "post"("workspace_id", "approval");

-- CreateIndex
CREATE UNIQUE INDEX "post_id_workspace_id_key" ON "post"("id", "workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "post_workspace_id_idempotency_key_key" ON "post"("workspace_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "post_media_asset_id_idx" ON "post_media"("asset_id");

-- CreateIndex
CREATE INDEX "post_media_workspace_id_idx" ON "post_media"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "post_media_post_id_position_key" ON "post_media"("post_id", "position");

-- CreateIndex
CREATE INDEX "post_target_status_due_at_idx" ON "post_target"("status", "due_at");

-- CreateIndex
CREATE INDEX "post_target_workspace_id_idx" ON "post_target"("workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "post_target_post_id_platform_key" ON "post_target"("post_id", "platform");

-- CreateIndex
CREATE INDEX "post_event_post_id_created_at_idx" ON "post_event"("post_id", "created_at");

-- CreateIndex
CREATE INDEX "post_event_workspace_id_idx" ON "post_event"("workspace_id");

-- AddForeignKey
ALTER TABLE "post" ADD CONSTRAINT "post_brand_id_workspace_id_fkey" FOREIGN KEY ("brand_id", "workspace_id") REFERENCES "brand"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_media" ADD CONSTRAINT "post_media_post_id_workspace_id_fkey" FOREIGN KEY ("post_id", "workspace_id") REFERENCES "post"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_media" ADD CONSTRAINT "post_media_asset_id_workspace_id_fkey" FOREIGN KEY ("asset_id", "workspace_id") REFERENCES "asset"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_target" ADD CONSTRAINT "post_target_post_id_workspace_id_fkey" FOREIGN KEY ("post_id", "workspace_id") REFERENCES "post"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "post_event" ADD CONSTRAINT "post_event_post_id_workspace_id_fkey" FOREIGN KEY ("post_id", "workspace_id") REFERENCES "post"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Hand-written: row-level security, same policy as every tenant table (see onboarding_foundation).
ALTER TABLE "post" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "post"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE "post_media" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_media" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "post_media"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE "post_target" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_target" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "post_target"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE "post_event" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_event" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "post_event"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

-- History is append-only for the application role.
REVOKE UPDATE, DELETE ON "post_event" FROM app_runtime;
