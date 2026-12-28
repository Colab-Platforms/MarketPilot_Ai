-- Canva export: a design edited in Canva is exported as PNG and saved as a new Library asset. The session records
-- which asset it produced, so a repeated save returns that asset instead of making another copy.
--
-- Hand-written, not generated. Prisma's diff would drop and recreate the source-asset foreign key from
-- 20261223120000_canva_edit_session, which would replace its manually maintained ON DELETE SET NULL (source_asset_id)
-- with RESTRICT. This migration does not touch that constraint. The new result-asset foreign key below keeps the
-- same column-list rule for the same reason: deleting the saved asset clears only result_asset_id.

-- AlterEnum: a library asset can now come from a Canva export.
ALTER TYPE "AssetSource" ADD VALUE IF NOT EXISTS 'canva';

-- AlterTable
ALTER TABLE "canva_edit_session" ADD COLUMN "result_asset_id" UUID;

-- CreateIndex: one saved asset per session per workspace.
CREATE UNIQUE INDEX "canva_edit_session_workspace_id_result_asset_id_key" ON "canva_edit_session"("workspace_id", "result_asset_id");

-- AddForeignKey: deleting the saved asset clears only result_asset_id. workspace_id and the session stay.
ALTER TABLE "canva_edit_session" ADD CONSTRAINT "canva_edit_session_result_asset_id_workspace_id_fkey" FOREIGN KEY ("result_asset_id", "workspace_id") REFERENCES "asset"("id", "workspace_id") ON DELETE SET NULL ("result_asset_id") ON UPDATE CASCADE;
