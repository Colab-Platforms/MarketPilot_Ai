'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Clapperboard, ImageIcon } from 'lucide-react';
import { cn } from '@marketpilot/ui';

const TABS = [
  { label: 'Images', href: '/create', icon: ImageIcon },
  { label: 'Reels', href: '/create/reels', icon: Clapperboard },
] as const;

// The Create page title, with Images and Reels as two tabs.
export function CreateHeader({ description }: { description: string }) {
  const pathname = usePathname();
  const inReels = pathname.startsWith('/create/reels');
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="font-display text-display font-bold md:text-stat">Create</h1>
        <p className="text-body text-ink-secondary md:text-lead">{description}</p>
      </div>
      <nav aria-label="What to make" className="flex rounded-lg bg-subtle p-1">
        {TABS.map(({ label, href, icon: Icon }) => {
          const current = (href === '/create/reels') === inReels;
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? 'page' : undefined}
              className={cn(
                'flex min-h-touch flex-1 items-center justify-center gap-2 rounded-md px-5 text-body font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:flex-none',
                current ? 'bg-surface text-ink shadow-1' : 'text-ink-secondary hover:text-ink',
              )}
            >
              <Icon className="size-5" strokeWidth={2} aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
