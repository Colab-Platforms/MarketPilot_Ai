-- Rollback for 20261223000000_canva_connection. Run by hand; Prisma never runs this file.
-- Drops only what the migration creates. Stored Canva connections (encrypted tokens) are deleted, and members must
-- reconnect after a re-apply. Canva consent stays active until revoked in Canva.
-- Run the rollbacks for later Canva migrations first, in reverse order.
DROP TABLE IF EXISTS "canva_connection";
DROP TYPE IF EXISTS "CanvaConnectionStatus";
