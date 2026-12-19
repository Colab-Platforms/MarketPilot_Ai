-- Rollback for 20261219000000_daily_idea_claims. Run only if no plan still holds a claim.
-- Dropping the column discards any claim that is still held.
DROP INDEX IF EXISTS "daily_idea_claimed_by_plan_id_idx";
ALTER TABLE "daily_idea" DROP COLUMN IF EXISTS "claimed_by_plan_id";
