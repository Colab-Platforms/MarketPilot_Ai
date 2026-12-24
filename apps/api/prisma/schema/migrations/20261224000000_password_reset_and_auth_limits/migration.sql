ALTER TABLE "email_otp" ADD COLUMN "purpose" TEXT NOT NULL DEFAULT 'verify';

CREATE TABLE "auth_attempt" (
    "id" UUID NOT NULL,
    "key_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "auth_attempt_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "auth_attempt_key_hash_created_at_idx" ON "auth_attempt"("key_hash", "created_at");
CREATE INDEX "auth_attempt_created_at_idx" ON "auth_attempt"("created_at");
