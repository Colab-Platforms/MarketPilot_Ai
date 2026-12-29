import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AuthGate } from '@/features/identity/auth-gate';
import { StrategyPrint } from '@/features/strategy/strategy-print';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('strategy.page');
  return { title: t('title') };
}

// Outside the app shell, so printing gives the strategy alone.
export default function Page() {
  return (
    <AuthGate mode="protected">
      <StrategyPrint />
    </AuthGate>
  );
}
