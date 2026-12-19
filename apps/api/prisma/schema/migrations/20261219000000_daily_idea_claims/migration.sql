-- A plan can reserve an unused idea while it is being prepared. The reservation is a nullable
-- column, not a status: a claim is not a use, so used_at and status keep their meaning.
ALTER TABLE "daily_idea" ADD COLUMN "claimed_by_plan_id" UUID;

-- Finds the ideas a plan holds, and the claims to recover when a plan is no longer open.
CREATE INDEX "daily_idea_claimed_by_plan_id_idx" ON "daily_idea"("claimed_by_plan_id");
