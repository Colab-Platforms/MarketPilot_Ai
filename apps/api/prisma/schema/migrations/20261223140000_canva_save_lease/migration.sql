-- Canva saves: a lease on the session, so only one save at a time can export, upload and record a copy. Without it,
-- two API instances could both upload to Cloudinary for the same design, and only one copy would be recorded.
--
-- Hand-written, like the rest of the Canva migrations. The lease columns are plain nullable columns: a lease with an
-- expired time is free, and no row lock is held while a save is in progress.

-- AlterTable
ALTER TABLE "canva_edit_session" ADD COLUMN "save_lease_token" TEXT, ADD COLUMN "save_lease_until" TIMESTAMP(3);
