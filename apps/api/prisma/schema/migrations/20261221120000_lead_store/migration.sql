-- Leads are now stored here, with the owner's status on the row. lead_mark held only that status and was empty.
DROP TABLE "lead_mark";

CREATE TABLE "lead" (
    "brand_id" UUID NOT NULL,
    "lead_id" TEXT NOT NULL,
    "workspace_id" UUID NOT NULL,
    "search_id" UUID NOT NULL,
    "company_name" TEXT NOT NULL,
    "contact_name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "website" TEXT,
    "location" TEXT,
    "lead_type" TEXT NOT NULL,
    "industry" TEXT,
    "source_url" TEXT,
    "score" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'new',
    "found_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lead_pkey" PRIMARY KEY ("brand_id","lead_id")
);

CREATE INDEX "lead_brand_id_status_idx" ON "lead"("brand_id", "status");
CREATE INDEX "lead_workspace_id_idx" ON "lead"("workspace_id");
CREATE INDEX "lead_search_id_idx" ON "lead"("search_id");

ALTER TABLE "lead" ADD CONSTRAINT "lead_brand_id_workspace_id_fkey" FOREIGN KEY ("brand_id", "workspace_id") REFERENCES "brand"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lead" ADD CONSTRAINT "lead_search_id_fkey" FOREIGN KEY ("search_id") REFERENCES "lead_search"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: row-level security, same policy as every tenant table.
ALTER TABLE "lead" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lead" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "lead"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);
