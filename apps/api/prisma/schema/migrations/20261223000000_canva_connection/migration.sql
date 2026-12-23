-- Canva connections: one row per workspace member who connected a Canva account. Tokens are encrypted by the
-- application before they reach this table. Additive only: a new enum and a new table.

-- CreateEnum
CREATE TYPE "CanvaConnectionStatus" AS ENUM ('connected', 'needs_reconnect');

-- CreateTable
CREATE TABLE "canva_connection" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "encrypted_access_token" TEXT NOT NULL,
    "encrypted_refresh_token" TEXT NOT NULL,
    "access_expires_at" TIMESTAMP(3) NOT NULL,
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "CanvaConnectionStatus" NOT NULL DEFAULT 'connected',
    "token_version" INTEGER NOT NULL DEFAULT 0,
    "refresh_lease_until" TIMESTAMP(3),
    "connected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "canva_connection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "canva_connection_user_id_idx" ON "canva_connection"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "canva_connection_workspace_id_user_id_key" ON "canva_connection"("workspace_id", "user_id");

-- AddForeignKey
ALTER TABLE "canva_connection" ADD CONSTRAINT "canva_connection_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "membership"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Hand-written: row-level security, same policy as every tenant table.
ALTER TABLE "canva_connection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "canva_connection" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "canva_connection"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid)
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid);
