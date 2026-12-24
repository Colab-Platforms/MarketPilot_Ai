import type { Metadata } from 'next';
import { dataDeletionStatusSchema, type DataDeletionStatus } from '@marketpilot/contracts';
import { Alert, Button, Input } from '@marketpilot/ui';
import { PageHero } from '@/features/marketing/page-hero';
import { RichText } from '@/features/marketing/rich-text';
import { Container } from '@/features/marketing/section';
import { env } from '@/lib/env';

export const metadata: Metadata = {
  title: 'Data deletion',
  description: 'How to delete the data MarketPilot holds from Facebook and Instagram, and where to check a deletion request.',
};

type Lookup = { kind: 'found'; request: DataDeletionStatus } | { kind: 'missing' } | { kind: 'unavailable' };

async function lookUp(code: string): Promise<Lookup> {
  try {
    const response = await fetch(`${env.apiUrl}/integrations/meta/data-deletion/${encodeURIComponent(code)}`, { cache: 'no-store' });
    if (response.status === 404) return { kind: 'missing' };
    if (!response.ok) return { kind: 'unavailable' };
    return { kind: 'found', request: dataDeletionStatusSchema.parse(await response.json()) };
  } catch {
    return { kind: 'unavailable' };
  }
}

const formatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

function Result({ lookup }: { lookup: Lookup }) {
  if (lookup.kind === 'unavailable') {
    return <Alert tone="warning" title="We could not check right now">Please try again in a few minutes.</Alert>;
  }
  if (lookup.kind === 'missing') {
    return (
      <Alert tone="danger" title="We could not find that code">
        Check the code from Facebook and try again.
      </Alert>
    );
  }
  const { request } = lookup;
  const done = request.status === 'completed';
  return (
    <Alert tone="success" title={done ? 'Your data has been deleted' : 'There was no data to delete'}>
      {done
        ? 'We removed your connected Facebook Pages and Instagram accounts, their access tokens and the engagement numbers we held from Meta.'
        : 'We did not hold any data linked to that Facebook user, so nothing needed to be removed.'}{' '}
      Request handled {formatter.format(new Date(request.requestedAt))} IST. Confirmation code: {request.code}
    </Alert>
  );
}

export default async function DataDeletionPage({ searchParams }: { searchParams: Promise<{ code?: string; account?: string }> }) {
  const { code, account } = await searchParams;
  const lookup = code ? await lookUp(code) : null;

  return (
    <>
      <PageHero
        eyebrow="Data deletion"
        title="Delete your Facebook and Instagram data"
        description="MarketPilot only keeps what it needs to publish your posts and show their results. Here is how to remove it, and how to check a request."
      />
      <Container className="flex max-w-content flex-col gap-8 pb-16 md:pb-24">
        {account === 'deleted' ? (
          <Alert tone="success" title="Your account is closed">
            It will be permanently deleted after 30 days. Sign in before then to restore it. We have emailed you the date.
          </Alert>
        ) : null}
        {lookup && code ? <Result lookup={lookup} /> : null}
        <section aria-labelledby="delete-steps" className="flex flex-col gap-4 text-lead text-ink-secondary">
          <h2 id="delete-steps" className="font-display text-title text-ink">
            Three ways to delete
          </h2>
          <ol className="flex list-decimal flex-col gap-4 pl-6">
            <li>
              <strong className="text-ink">In MarketPilot.</strong> Sign in, open Settings, then Channels, and choose “Delete my Meta data”. It
              removes every connected account, its access token and the engagement numbers, straight away.
            </li>
            <li>
              <strong className="text-ink">From Facebook.</strong> Open Settings, then Business Integrations, choose MarketPilot and select
              Remove. Facebook tells us, we delete your data, and Facebook shows you a confirmation code. Enter it below to check.
            </li>
            <li>
              <strong className="text-ink">Delete everything.</strong> The owner signs in, opens Settings, then Delete account, and enters the code we
              email. The account closes at once and is permanently deleted after 30 days; signing in before then restores it. If you cannot sign in, ask us from the contact page.
            </li>
          </ol>
          <p>
            <RichText text="Posts already live on Instagram or Facebook stay there until you delete them on Meta. See the [[privacy|privacy policy]] for what we keep and for how long." />
          </p>
        </section>
        <form method="get" className="flex flex-col gap-3" aria-labelledby="check-title">
          <h2 id="check-title" className="font-display text-title">
            Check a deletion request
          </h2>
          <label htmlFor="code" className="text-label text-ink-secondary">
            Confirmation code
          </label>
          <div className="flex flex-col gap-3 md:flex-row">
            <Input id="code" name="code" defaultValue={code ?? ''} autoComplete="off" required className="h-control-lg min-w-0 flex-1" />
            <Button type="submit" size="lg">
              Check status
            </Button>
          </div>
        </form>
      </Container>
    </>
  );
}
