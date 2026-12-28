-- Rollback for 20261223140000_canva_save_lease. Run by hand; Prisma never runs this file.
ALTER TABLE "canva_edit_session" DROP COLUMN IF EXISTS "save_lease_until", DROP COLUMN IF EXISTS "save_lease_token";
