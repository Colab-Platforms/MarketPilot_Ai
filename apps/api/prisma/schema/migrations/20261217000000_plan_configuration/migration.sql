-- Configurable planning (docs/AUTO_PLANNER.md). Enum values come first, in their own migration:
-- Postgres cannot use a value in the transaction that adds it, and the index changes below use them.
ALTER TYPE "PostPlanStatus" ADD VALUE 'building';
ALTER TYPE "PostPlanStatus" ADD VALUE 'review';
ALTER TYPE "PostPlanStatus" ADD VALUE 'cancelled';
ALTER TYPE "PlanItemStatus" ADD VALUE 'proposed';
ALTER TYPE "PlanItemStatus" ADD VALUE 'removed';

-- AlterTable: the saved settings, versioning and idempotency of a plan.
ALTER TABLE "post_plan"
    ADD COLUMN "config" JSONB NOT NULL DEFAULT '{}',
    ADD COLUMN "idempotency_key" TEXT,
    ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN "period" TEXT,
    ADD COLUMN "from_day" TEXT,
    ADD COLUMN "to_day" TEXT,
    ADD COLUMN "confirmed_at" TIMESTAMP(3);

-- AlterTable: a draft's format, product and places.
ALTER TABLE "post_plan_item"
    ADD COLUMN "format" TEXT NOT NULL DEFAULT 'image',
    ADD COLUMN "product_id" UUID,
    ADD COLUMN "platforms" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- The idea_batch_* product scope. Existing batches are brand-wide ('all').
ALTER TABLE "idea_batch"
    ADD COLUMN "scope" TEXT NOT NULL DEFAULT 'all',
    ADD COLUMN "product_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];
