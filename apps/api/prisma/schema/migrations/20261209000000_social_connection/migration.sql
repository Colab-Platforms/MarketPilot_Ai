-- CreateEnum
CREATE TYPE "PlatformConnectionStatus" AS ENUM ('connected', 'expired', 'revoked');

-- CreateTable
CREATE TABLE "social_connection" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "platform" "PostPlatform" NOT NULL,
    "external_id" TEXT NOT NULL,
    "page_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT,
    "picture_url" TEXT,
    "encrypted_token" TEXT NOT NULL,
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "expires_at" TIMESTAMP(3),
    "status" "PlatformConnectionStatus" NOT NULL DEFAULT 'connected',
    "connected_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_connection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "social_connection_id_workspace_id_key" ON "social_connection"("id", "workspace_id");

-- CreateIndex
CREATE UNIQUE INDEX "social_connection_brand_id_platform_external_id_key" ON "social_connection"("brand_id", "platform", "external_id");

-- CreateIndex
CREATE INDEX "social_connection_workspace_id_idx" ON "social_connection"("workspace_id");

-- AddForeignKey
ALTER TABLE "social_connection" ADD CONSTRAINT "social_connection_brand_id_workspace_id_fkey" FOREIGN KEY ("brand_id", "workspace_id") REFERENCES "brand"("id", "workspace_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: row-level security, same policy as every tenant table (see onboarding_foundation).
ALTER TABLE "social_connection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "social_connection" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "social_connection"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);
