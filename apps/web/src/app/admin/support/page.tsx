import type { Metadata } from 'next';
import { AppShell } from '@/components/shell/app-shell';
import { AuthGate } from '@/features/identity/auth-gate';
import { SupportInbox } from '@/features/support/support-inbox';

export const metadata: Metadata = { title: 'Support inbox', robots: { index: false } };

// The API decides who is staff; this page only shows what it returns.
export default async function SupportInboxPage({ searchParams }: { searchParams: Promise<{ ticket?: string }> }) {
  const { ticket } = await searchParams;
  return (
    <AuthGate mode="protected">
      <AppShell>
        <SupportInbox ticketId={ticket} />
      </AppShell>
    </AuthGate>
  );
}
