-- Rollback for 20261223120000_canva_edit_session. Run only if no session row is needed. Deleting sessions does not
-- delete any design in Canva. Run by hand; Prisma never runs this file.
DROP TABLE IF EXISTS "canva_edit_session";
DROP TYPE IF EXISTS "CanvaSessionStatus";
