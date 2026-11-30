-- AlterTable
ALTER TABLE "studio_generation" ADD COLUMN     "concepts" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "studio_output" ADD COLUMN     "recipe_id" TEXT;
