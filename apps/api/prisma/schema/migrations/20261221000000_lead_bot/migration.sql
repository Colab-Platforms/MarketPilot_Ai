-- CreateTable
CREATE TABLE "lead_search" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "requested_by_user_id" UUID NOT NULL,
    "sellbird_business_id" TEXT,
    "config" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_search_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_mark" (
    "brand_id" UUID NOT NULL,
    "lead_id" TEXT NOT NULL,
    "workspace_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lead_mark_pkey" PRIMARY KEY ("brand_id","lead_id")
);

-- CreateIndex
CREATE INDEX "lead_search_brand_id_created_at_idx" ON "lead_search"("brand_id", "created_at");

-- CreateIndex
CREATE INDEX "lead_search_workspace_id_idx" ON "lead_search"("workspace_id");

-- CreateIndex
CREATE INDEX "lead_mark_workspace_id_idx" ON "lead_mark"("workspace_id");

-- AddForeignKey
ALTER TABLE "lead_search" ADD CONSTRAINT "lead_search_brand_id_workspace_id_fkey" FOREIGN KEY ("brand_id", "workspace_id") REFERENCES "brand"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_mark" ADD CONSTRAINT "lead_mark_brand_id_workspace_id_fkey" FOREIGN KEY ("brand_id", "workspace_id") REFERENCES "brand"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: row-level security, same policy as every tenant table (see onboarding_foundation).
ALTER TABLE "lead_search" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lead_search" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "lead_search"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE "lead_mark" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lead_mark" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "lead_mark"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);
