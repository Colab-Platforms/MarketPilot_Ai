ALTER TABLE "user" ADD COLUMN "terms_version" TEXT;
ALTER TABLE "user" ADD COLUMN "terms_accepted_at" TIMESTAMP(3);

CREATE TABLE "renewal_reminder" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "days_before" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "renewal_reminder_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "renewal_reminder_workspace_id_period_end_days_before_key" ON "renewal_reminder"("workspace_id", "period_end", "days_before");
ALTER TABLE "renewal_reminder" ADD CONSTRAINT "renewal_reminder_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: row-level security, same policy as every tenant table.
ALTER TABLE "renewal_reminder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "renewal_reminder" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "renewal_reminder"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);
