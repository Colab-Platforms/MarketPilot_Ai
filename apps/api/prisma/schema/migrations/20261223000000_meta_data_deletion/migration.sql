-- CreateEnum
CREATE TYPE "DataDeletionStatus" AS ENUM ('completed', 'nothing_found');

-- AlterTable
ALTER TABLE "social_connection" ADD COLUMN "meta_user_id" TEXT;

-- CreateTable
CREATE TABLE "data_deletion_request" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "status" "DataDeletionStatus" NOT NULL,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_deletion_request_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "data_deletion_request_code_key" ON "data_deletion_request"("code");

-- CreateIndex
CREATE INDEX "social_connection_meta_user_id_idx" ON "social_connection"("meta_user_id");
