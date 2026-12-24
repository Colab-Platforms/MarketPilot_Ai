-- Rollback for 20261223130000_canva_export_result. Run by hand; Prisma never runs this file.
-- Drops only what the migration adds. PostgreSQL cannot remove a value from an enum without rebuilding the type, so
-- the 'canva' value of AssetSource stays. Library assets already saved from Canva keep source = 'canva'.
ALTER TABLE "canva_edit_session" DROP CONSTRAINT IF EXISTS "canva_edit_session_result_asset_id_workspace_id_fkey";
DROP INDEX IF EXISTS "canva_edit_session_workspace_id_result_asset_id_key";
ALTER TABLE "canva_edit_session" DROP COLUMN IF EXISTS "result_asset_id";
