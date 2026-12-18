-- One open plan per brand. Building, review, queued and running all count as open.
DROP INDEX "post_plan_one_open_per_brand";
CREATE UNIQUE INDEX "post_plan_one_open_per_brand" ON "post_plan"("brand_id")
    WHERE "status" IN ('building', 'review', 'queued', 'running');

-- A retried request with the same key returns the plan it made the first time.
CREATE UNIQUE INDEX "post_plan_workspace_id_idempotency_key_key" ON "post_plan"("workspace_id", "idempotency_key");

-- Ideas are unique per brand, day, kind and product scope, so a product-specific batch can sit
-- beside the brand-wide one for the same day.
DROP INDEX "idea_batch_brand_id_day_kind_key";
CREATE UNIQUE INDEX "idea_batch_brand_id_day_kind_scope_key" ON "idea_batch"("brand_id", "day", "kind", "scope");
