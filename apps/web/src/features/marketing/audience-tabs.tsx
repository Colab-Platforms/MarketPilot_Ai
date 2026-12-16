'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { Button, PillToggle } from '@marketpilot/ui';
import { bandPrimary } from './band-actions';
import { audiences } from './content/about';

const options = audiences.map((a) => ({ value: a.key, label: a.tab }));

export function AudienceTabs() {
  const [key, setKey] = useState(audiences[0]?.key ?? '');
  const [approved, setApproved] = useState<string[]>([]);
  const audience = audiences.find((a) => a.key === key);
  if (!audience) return null;
  const approvedCount = audience.week.filter((post) => approved.includes(post.text)).length;

  function toggle(text: string) {
    setApproved((list) => (list.includes(text) ? list.filter((t) => t !== text) : [...list, text]));
  }

  return (
    <div className="flex flex-col gap-4">
      <PillToggle label="Who it is for" layout="chips" options={options} value={key} onChange={setKey} />
      <div className="flex flex-col gap-6 rounded-2xl bg-band p-4 text-tile-white md:p-8 lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-4">
          <h3 className="font-display text-display font-extrabold">{audience.title}</h3>
          <p className="text-lead">{audience.body}</p>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-label font-semibold">
            {audience.examples.map((example) => (
              <li key={example} className="rounded-full bg-glass px-3 py-1">
                {example}
              </li>
            ))}
          </ul>
          <Button asChild size="lg" className={bandPrimary}>
            <Link href={audience.href}>
              {audience.cta}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-xl bg-surface p-4 text-ink">
          <div className="flex justify-between gap-2 text-caption font-bold text-ink-tertiary">
            <span>A sample week, planned for you</span>
            <span aria-live="polite">
              {approvedCount} of {audience.week.length} approved
            </span>
          </div>
          {audience.week.map((post) => {
            const done = approved.includes(post.text);
            return (
              <div key={post.text} className="flex items-center gap-3 rounded-lg bg-subtle px-3 py-2">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-caption font-bold text-ink-tertiary">
                    {post.day} · {post.kind}
                  </span>
                  <span className="text-body">{post.text}</span>
                </span>
                <Button
                  variant={done ? 'primary' : 'secondary'}
                  className="min-h-touch w-12 px-0"
                  aria-pressed={done}
                  aria-label={`Approve ${post.text}`}
                  onClick={() => toggle(post.text)}
                >
                  <Check className="size-4" strokeWidth={2.4} aria-hidden="true" />
                </Button>
              </div>
            );
          })}
          <span className="text-caption text-ink-tertiary">Tap the tick to approve a post. Nothing goes out until you do.</span>
        </div>
      </div>
    </div>
  );
}
