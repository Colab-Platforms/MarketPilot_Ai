'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { useTranslations } from 'next-intl';
import { Button, Card } from '@marketpilot/ui';
import { readConsent, REOPEN_CONSENT_EVENT, saveConsent, type Consent } from '@/lib/cookie-consent';

const PIXEL_ID_FORMAT = /^\d{8,20}$/;

// The pixel is not loaded at all until the visitor accepts. Withdrawing reloads the page, which is
// the only reliable way to stop a script that is already running.
export function MetaPixel({ pixelId }: { pixelId: string | undefined }) {
  const t = useTranslations('common.consent');
  const [consent, setConsent] = useState<Consent | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const saved = readConsent();
    setConsent(saved);
    setAsking(saved === null);
    const reopen = () => setAsking(true);
    window.addEventListener(REOPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(REOPEN_CONSENT_EVENT, reopen);
  }, []);

  if (!pixelId || !PIXEL_ID_FORMAT.test(pixelId)) return null;

  function choose(value: Consent) {
    saveConsent(value);
    setAsking(false);
    if (consent === 'accepted' && value === 'rejected') return window.location.reload();
    setConsent(value);
  }

  return (
    <>
      {consent === 'accepted' ? (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${pixelId}');
fbq('track', 'PageView');`}
        </Script>
      ) : null}
      {asking ? (
        <section aria-label={t('title')} className="fixed inset-x-4 bottom-24 z-30 mx-auto max-w-content md:bottom-4">
          <Card className="flex flex-col gap-3 shadow-3 md:flex-row md:items-center md:justify-between">
            <p className="text-body text-ink">{t('message')}</p>
            <div className="flex shrink-0 gap-2">
              <Button variant="secondary" onClick={() => choose('rejected')}>
                {t('reject')}
              </Button>
              <Button variant="secondary" onClick={() => choose('accepted')}>
                {t('accept')}
              </Button>
            </div>
          </Card>
        </section>
      ) : null}
    </>
  );
}
