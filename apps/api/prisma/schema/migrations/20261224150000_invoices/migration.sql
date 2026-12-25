CREATE TABLE "billing_details" (
    "workspace_id" UUID NOT NULL,
    "legal_name" TEXT NOT NULL,
    "gstin" TEXT NOT NULL,
    "address_line" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "pincode" TEXT NOT NULL,
    "state_code" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "billing_details_pkey" PRIMARY KEY ("workspace_id"),
    CONSTRAINT "billing_details_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "invoice" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "payment_order_id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "is_test" BOOLEAN NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL,
    "seller" JSONB NOT NULL,
    "buyer" JSONB NOT NULL,
    "description" TEXT NOT NULL,
    "period_start" TIMESTAMP(3),
    "period_end" TIMESTAMP(3),
    "place_of_supply" TEXT NOT NULL,
    "sac" TEXT NOT NULL,
    "base_paise" INTEGER NOT NULL,
    "cgst_paise" INTEGER NOT NULL,
    "sgst_paise" INTEGER NOT NULL,
    "igst_paise" INTEGER NOT NULL,
    "total_paise" INTEGER NOT NULL,
    "gst_percent" DOUBLE PRECISION NOT NULL,
    "paid_at" TIMESTAMP(3) NOT NULL,
    "payment_reference" TEXT NOT NULL,
    CONSTRAINT "invoice_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "invoice_counter" (
    "series" TEXT NOT NULL,
    "last_number" INTEGER NOT NULL,
    CONSTRAINT "invoice_counter_pkey" PRIMARY KEY ("series")
);

CREATE UNIQUE INDEX "invoice_payment_order_id_key" ON "invoice"("payment_order_id");
CREATE UNIQUE INDEX "invoice_number_key" ON "invoice"("number");
CREATE INDEX "invoice_workspace_id_issued_at_idx" ON "invoice"("workspace_id", "issued_at");

ALTER TABLE "billing_details" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "billing_details" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "billing_details"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE "invoice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoice" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "invoice"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

-- An issued invoice is a tax record: the runtime role can add one but never change or remove it.
REVOKE UPDATE, DELETE ON "invoice" FROM app_runtime;
REVOKE DELETE ON "invoice_counter" FROM app_runtime;
