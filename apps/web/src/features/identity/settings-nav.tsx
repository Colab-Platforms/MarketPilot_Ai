'use client';

import { useEffect, useState } from 'react';
import { cn } from '@marketpilot/ui';

export interface SettingsNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
}

export interface SettingsNavGroup {
  title: string;
  items: SettingsNavItem[];
}

export function SettingsNav({ groups, label }: { groups: SettingsNavGroup[]; label: string }) {
  const ids = groups.flatMap((group) => group.items.map((item) => item.id));
  const [active, setActive] = useState(ids[0] ?? '');

  useEffect(() => {
    const sync = () => {
      const hash = window.location.hash.slice(1);
      if (ids.includes(hash)) setActive(hash);
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        const first = ids.find((id) => visible.has(id));
        if (first) setActive(first);
      },
      { rootMargin: '-80px 0px -60% 0px' },
    );
    for (const id of ids) {
      const node = document.getElementById(id);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <nav aria-label={label} className="lg:sticky lg:top-8 lg:w-aside lg:shrink-0 lg:self-start">
      <div className="flex gap-4 overflow-x-auto pb-1 lg:flex-col lg:gap-6 lg:overflow-visible lg:pb-0">
        {groups.map((group) => (
          <div key={group.title} className="flex shrink-0 flex-col gap-1 lg:shrink">
            <p className="hidden px-3 pb-1 text-caption font-semibold uppercase tracking-wide text-ink-tertiary lg:block">
              {group.title}
            </p>
            <ul className="flex gap-1 lg:flex-col">
              {group.items.map((item) => {
                const current = item.id === active;
                return (
                  <li key={item.id} className="shrink-0">
                    <a
                      href={`#${item.id}`}
                      aria-current={current ? 'true' : undefined}
                      onClick={() => setActive(item.id)}
                      className={cn(
                        'flex min-h-touch items-center gap-3 whitespace-nowrap rounded-lg px-3 text-lead transition-colors duration-fast ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                        current ? 'bg-accent-subtle font-semibold text-accent' : 'font-medium text-ink-secondary hover:bg-subtle hover:text-ink',
                      )}
                    >
                      <span className="shrink-0 [&>svg]:size-5">{item.icon}</span>
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
