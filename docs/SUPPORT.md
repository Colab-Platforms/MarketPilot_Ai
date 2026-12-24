# Help desk and account deletion

## Help desk (`modules/support`)

- A signed-in user raises a request at `/help-desk` (question, complaint, billing, technical) and sees only their own.
- Status: `open` (we owe a reply, due in 2 days), `answered`, `closed`. Writing again reopens it.
- Staff answer at `/admin/support`. Staff are verified accounts listed in `SUPPORT_ADMIN_EMAILS`. In production this needs `EMAIL_VERIFICATION_REQUIRED=true`.
- New and reopened requests are emailed to `SUPPORT_EMAIL`; a staff reply emails the customer a link.
- The support tables have row-level security with one extra door, `PrismaService.withSupportStaff`, used only by the staff service.
- Not built: attachments, reminders when a reply is overdue (the inbox marks it).

## Account deletion (`modules/account`)

- Owner only, confirmed by an emailed code.
- Soft delete: `workspace.is_deleted` and `deleted_at` are set and every session is revoked. Nothing is removed.
- While marked, background jobs skip the workspace (`LIVE_BRAND` in `common/tenancy`). A new job must use it.
- The owner signing in within 30 days restores it (`identity/account-restore.service.ts`).
- After 30 days `AccountPurgeService` (hourly) removes the workspace and everything under it, users who belong to no other workspace, and matching enterprise inquiries, in one transaction.
- Kept: `payment_order` and `credit_ledger_entry` (tax and accounting law), which hold ids only.
- Files: every root in `infra/storage/media-folders.ts` is emptied at purge time and again after an hour. A new storage root must be added there.
- Not covered: copies cached by the Cloudinary CDN (cache invalidation is not enabled by default), lead searches held by SellBird, database backups, and posts live on Meta.
