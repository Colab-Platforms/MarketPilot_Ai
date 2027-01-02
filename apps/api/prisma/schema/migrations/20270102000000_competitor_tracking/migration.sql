CREATE TABLE "tracked_account" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "username" TEXT NOT NULL,
    "name" TEXT,
    "picture_url" TEXT,
    "is_own" BOOLEAN NOT NULL DEFAULT false,
    "checked_at" TIMESTAMP(3),
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "tracked_account_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "account_snapshot" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "followers" INTEGER NOT NULL,
    "media_count" INTEGER NOT NULL,
    CONSTRAINT "account_snapshot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "account_post" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "external_id" TEXT NOT NULL,
    "caption" TEXT,
    "format" TEXT NOT NULL,
    "permalink" TEXT NOT NULL,
    "posted_at" TIMESTAMP(3) NOT NULL,
    "likes" INTEGER,
    "comments" INTEGER,
    "views" INTEGER,
    CONSTRAINT "account_post_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tracked_account_brand_id_username_key" ON "tracked_account"("brand_id", "username");
CREATE INDEX "tracked_account_workspace_id_idx" ON "tracked_account"("workspace_id");
CREATE INDEX "tracked_account_checked_at_idx" ON "tracked_account"("checked_at");
CREATE UNIQUE INDEX "account_snapshot_account_id_day_key" ON "account_snapshot"("account_id", "day");
CREATE INDEX "account_snapshot_workspace_id_idx" ON "account_snapshot"("workspace_id");
CREATE UNIQUE INDEX "account_post_account_id_external_id_key" ON "account_post"("account_id", "external_id");
CREATE INDEX "account_post_account_id_posted_at_idx" ON "account_post"("account_id", "posted_at");
CREATE INDEX "account_post_workspace_id_idx" ON "account_post"("workspace_id");

ALTER TABLE "tracked_account" ADD CONSTRAINT "tracked_account_brand_id_workspace_id_fkey" FOREIGN KEY ("brand_id", "workspace_id") REFERENCES "brand"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "account_snapshot" ADD CONSTRAINT "account_snapshot_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "tracked_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "account_post" ADD CONSTRAINT "account_post_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "tracked_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: row-level security, same policy as every tenant table (see onboarding_foundation).
DO $$
DECLARE
  tenant_table text;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY['tracked_account', 'account_snapshot', 'account_post']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tenant_table);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tenant_table);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (workspace_id = nullif(current_setting(''app.workspace_id'', true), '''')::uuid) WITH CHECK (workspace_id = nullif(current_setting(''app.workspace_id'', true), '''')::uuid)',
      tenant_table
    );
  END LOOP;
END $$;
