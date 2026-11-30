-- AlterEnum
ALTER TYPE "SourceType" ADD VALUE 'feedback';

-- AlterTable
ALTER TABLE "memory_preference" ADD COLUMN     "confidence" REAL NOT NULL DEFAULT 0,
ADD COLUMN     "evidence" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "memory_event" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "actor_user_id" UUID,
    "type" TEXT NOT NULL,
    "subject_type" TEXT NOT NULL,
    "subject_id" UUID,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "memory_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "memory_event_brand_id_type_created_at_idx" ON "memory_event"("brand_id", "type", "created_at");

-- CreateIndex
CREATE INDEX "memory_event_workspace_id_idx" ON "memory_event"("workspace_id");

-- AddForeignKey
ALTER TABLE "memory_event" ADD CONSTRAINT "memory_event_brand_id_workspace_id_fkey" FOREIGN KEY ("brand_id", "workspace_id") REFERENCES "brand"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Hand-written: row-level security, same policy as every tenant table (see onboarding_foundation).
ALTER TABLE "memory_event" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memory_event" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "memory_event"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);
