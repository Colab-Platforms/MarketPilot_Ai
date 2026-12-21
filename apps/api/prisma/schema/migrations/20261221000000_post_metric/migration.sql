-- CreateTable
CREATE TABLE "post_metric" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "post_target_id" UUID NOT NULL,
    "likes" INTEGER,
    "comments" INTEGER,
    "shares" INTEGER,
    "saves" INTEGER,
    "reach" INTEGER,
    "views" INTEGER,
    "fetched_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "post_metric_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "post_metric_post_target_id_key" ON "post_metric"("post_target_id");

-- CreateIndex
CREATE INDEX "post_metric_workspace_id_idx" ON "post_metric"("workspace_id");

-- AddForeignKey
ALTER TABLE "post_metric" ADD CONSTRAINT "post_metric_post_target_id_fkey" FOREIGN KEY ("post_target_id") REFERENCES "post_target"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: row-level security, same policy as every tenant table (see onboarding_foundation).
ALTER TABLE "post_metric" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_metric" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "post_metric"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);
