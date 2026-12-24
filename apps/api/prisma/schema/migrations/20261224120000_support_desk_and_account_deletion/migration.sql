CREATE TYPE "SupportCategory" AS ENUM ('question', 'complaint', 'billing', 'technical');
CREATE TYPE "SupportStatus" AS ENUM ('open', 'answered', 'closed');
CREATE TYPE "SupportAuthor" AS ENUM ('customer', 'staff');

CREATE TABLE "support_ticket" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "category" "SupportCategory" NOT NULL,
    "subject" TEXT NOT NULL,
    "status" "SupportStatus" NOT NULL DEFAULT 'open',
    "reply_due_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "support_ticket_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "support_message" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "author" "SupportAuthor" NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "support_message_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "account_deletion" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "media_purged_at" TIMESTAMP(3),
    CONSTRAINT "account_deletion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "support_ticket_workspace_id_user_id_updated_at_idx" ON "support_ticket"("workspace_id", "user_id", "updated_at");
CREATE INDEX "support_ticket_status_reply_due_at_idx" ON "support_ticket"("status", "reply_due_at");
CREATE INDEX "support_message_ticket_id_created_at_idx" ON "support_message"("ticket_id", "created_at");
CREATE UNIQUE INDEX "account_deletion_workspace_id_key" ON "account_deletion"("workspace_id");
CREATE INDEX "account_deletion_media_purged_at_requested_at_idx" ON "account_deletion"("media_purged_at", "requested_at");

ALTER TABLE "support_ticket" ADD CONSTRAINT "support_ticket_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "support_message" ADD CONSTRAINT "support_message_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "support_ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: row-level security. Support staff read across workspaces, only in transactions that say so.
ALTER TABLE "support_ticket" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "support_ticket" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "support_ticket"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid OR current_setting('app.support_staff', true) = 'on')
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid OR current_setting('app.support_staff', true) = 'on');

ALTER TABLE "support_message" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "support_message" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "support_message"
  USING (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid OR current_setting('app.support_staff', true) = 'on')
  WITH CHECK (workspace_id = nullif(current_setting('app.workspace_id', true), '')::uuid OR current_setting('app.support_staff', true) = 'on');

-- Hand-written: a conversation cannot be rewritten after the fact.
REVOKE UPDATE, DELETE ON "support_message" FROM app_runtime;
