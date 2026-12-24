-- Canva edit sessions: one row per Canva design a member opened from a Library picture.
--
-- Generated from prisma/schema (CanvaEditSession), then hand-edited where Prisma cannot express the rule:
--   * the source-asset foreign key uses ON DELETE SET NULL (source_asset_id), a column list (PostgreSQL 15+).
--     A plain SET NULL would also clear workspace_id, which is NOT NULL, so deleting a picture would fail.
--   * the two CHECK constraints and the row-level security policy are written by hand.
-- The schema file says the same. Do not regenerate the source-asset foreign key from the schema.

-- CreateEnum
CREATE TYPE "CanvaSessionStatus" AS ENUM ('active', 'removed', 'unavailable');

-- CreateTable
CREATE TABLE "canva_edit_session" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "source_asset_id" UUID,
    "canva_asset_id" TEXT,
    "canva_design_id" TEXT NOT NULL,
    "status" "CanvaSessionStatus" NOT NULL DEFAULT 'active',
    "link_valid_until" TIMESTAMP(3) NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "last_opened_at" TIMESTAMP(3),
    "removed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "canva_edit_session_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "canva_edit_session_removed_consistency_check" CHECK (("status" = 'removed') = ("removed_at" IS NOT NULL)),
    CONSTRAINT "canva_edit_session_link_order_check" CHECK ("link_valid_until" > "created_at"),
    CONSTRAINT "canva_edit_session_idempotency_key_length_check" CHECK (char_length("idempotency_key") BETWEEN 1 AND 100),
    CONSTRAINT "canva_edit_session_design_id_check" CHECK (char_length("canva_design_id") > 0)
);

-- CreateIndex
CREATE INDEX "canva_edit_session_workspace_id_user_id_created_at_idx" ON "canva_edit_session"("workspace_id", "user_id", "created_at");

-- CreateIndex
CREATE INDEX "canva_edit_session_source_asset_id_idx" ON "canva_edit_session"("source_asset_id");

-- CreateIndex
CREATE UNIQUE INDEX "canva_edit_session_workspace_id_user_id_idempotency_key_key" ON "canva_edit_session"("workspace_id", "user_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "canva_edit_session_workspace_id_canva_design_id_key" ON "canva_edit_session"("workspace_id", "canva_design_id");

-- AddForeignKey: the owner must be a current member. Removing the member removes their sessions.
ALTER TABLE "canva_edit_session" ADD CONSTRAINT "canva_edit_session_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "membership"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: deleting the picture clears only source_asset_id. workspace_id and the session itself stay.
ALTER TABLE "canva_edit_session" ADD CONSTRAINT "canva_edit_session_source_asset_id_workspace_id_fkey" FOREIGN KEY ("source_asset_id", "workspace_id") REFERENCES "asset"("id", "workspace_id") ON DELETE SET NULL ("source_asset_id") ON UPDATE CASCADE;

-- Row-level security: the same policy as every other tenant table.
ALTER TABLE "canva_edit_session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "canva_edit_session" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "canva_edit_session"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);
