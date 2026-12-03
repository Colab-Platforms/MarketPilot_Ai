-- AlterTable
ALTER TABLE "brand_competitor" ADD COLUMN     "profile" JSONB,
ADD COLUMN     "research_status" "CompetitorDiscoveryStatus",
ADD COLUMN     "research_started_at" TIMESTAMP(3),
ADD COLUMN     "researched_at" TIMESTAMP(3);
