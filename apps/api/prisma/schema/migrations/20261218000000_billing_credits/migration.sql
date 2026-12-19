-- CreateEnum
CREATE TYPE "CreditBucket" AS ENUM ('plan', 'topup');
CREATE TYPE "CreditEntryKind" AS ENUM ('grant', 'topup', 'spend', 'release', 'expire', 'adjust');
CREATE TYPE "PaymentPurpose" AS ENUM ('plan', 'topup');
CREATE TYPE "PaymentOrderStatus" AS ENUM ('created', 'paid', 'failed', 'expired');

-- AlterTable
ALTER TABLE "workspace" ALTER COLUMN "plan" SET DEFAULT 'free';

-- CreateTable
CREATE TABLE "subscription" (
    "workspace_id" UUID NOT NULL,
    "plan_code" TEXT NOT NULL,
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "subscription_pkey" PRIMARY KEY ("workspace_id")
);

CREATE TABLE "credit_ledger_entry" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "bucket" "CreditBucket" NOT NULL,
    "kind" "CreditEntryKind" NOT NULL,
    "delta" DECIMAL(14,6) NOT NULL,
    "feature" TEXT,
    "cost_usd" DOUBLE PRECISION,
    "usd_inr" DOUBLE PRECISION,
    "reference_id" TEXT,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "credit_ledger_entry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "payment_order" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "purpose" "PaymentPurpose" NOT NULL,
    "plan_code" TEXT,
    "topup_pack_code" TEXT,
    "credits" INTEGER,
    "base_paise" INTEGER NOT NULL,
    "gst_paise" INTEGER NOT NULL,
    "total_paise" INTEGER NOT NULL,
    "status" "PaymentOrderStatus" NOT NULL DEFAULT 'created',
    "gateway_order_id" TEXT NOT NULL,
    "gateway_payment_id" TEXT,
    "idempotency_key" TEXT NOT NULL,
    "paid_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_order_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "fx_rate" (
    "id" UUID NOT NULL,
    "base" TEXT NOT NULL,
    "quote" TEXT NOT NULL,
    "rate" DOUBLE PRECISION NOT NULL,
    "source" TEXT NOT NULL,
    "fetched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "fx_rate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "enterprise_inquiry" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "team_size" TEXT,
    "message" TEXT,
    "workspace_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "enterprise_inquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "credit_ledger_entry_workspace_id_idempotency_key_key" ON "credit_ledger_entry"("workspace_id", "idempotency_key");
CREATE INDEX "credit_ledger_entry_workspace_id_created_at_idx" ON "credit_ledger_entry"("workspace_id", "created_at");
CREATE UNIQUE INDEX "payment_order_gateway_order_id_key" ON "payment_order"("gateway_order_id");
CREATE UNIQUE INDEX "payment_order_workspace_id_idempotency_key_key" ON "payment_order"("workspace_id", "idempotency_key");
CREATE INDEX "payment_order_workspace_id_created_at_idx" ON "payment_order"("workspace_id", "created_at");
CREATE INDEX "fx_rate_base_quote_fetched_at_idx" ON "fx_rate"("base", "quote", "fetched_at");
CREATE INDEX "enterprise_inquiry_created_at_idx" ON "enterprise_inquiry"("created_at");

-- Hand-written: row-level security, same policy as every tenant table (see onboarding_foundation).
ALTER TABLE "subscription" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscription" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "subscription"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE "credit_ledger_entry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "credit_ledger_entry" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "credit_ledger_entry"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE "payment_order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_order" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "payment_order"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

-- Hand-written: the ledger is append-only for the runtime role, so a bug cannot rewrite history.
REVOKE UPDATE, DELETE ON "credit_ledger_entry" FROM app_runtime;
