ALTER TABLE "workspace" ADD COLUMN "is_deleted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "workspace" ADD COLUMN "deleted_at" TIMESTAMP(3);
CREATE INDEX "workspace_is_deleted_deleted_at_idx" ON "workspace"("is_deleted", "deleted_at");
