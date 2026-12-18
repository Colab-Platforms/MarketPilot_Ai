'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { Button, cn } from '@marketpilot/ui';
import { ThemeToggle } from '@/components/theme-toggle';
import { Logo } from './logo';
import { pageLinks } from './nav';
import { Container, focusRing } from './section';

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const linkClass = (href: string) =>
    cn(
      'flex min-h-touch items-center border-b-2 text-body font-medium transition-colors duration-fast ease-standard hover:text-ink',
      pathname === href ? 'border-highlight text-ink' : 'border-transparent text-ink-secondary',
      focusRing,
    );

  return (
    <header className="bg-canvas" onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
      <Container className="flex h-topbar items-center justify-between gap-2">
        <Link href="/" aria-label="MarketPilot home" className={`rounded-sm ${focusRing}`}>
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
          {pageLinks.map((link) => (
            <Link key={link.href} href={link.href} aria-current={pathname === link.href ? 'page' : undefined} className={linkClass(link.href)}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild variant="ghost" className="hidden md:inline-flex">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild className="hidden font-bold md:inline-flex">
            <Link href="/register">Get started</Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden"
            aria-label="Menu"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </Button>
        </div>
      </Container>
      {open ? (
        <nav id="site-menu" aria-label="Menu" className="border-b border-line lg:hidden">
          <Container className="flex flex-col items-start pb-3">
            {[...pageLinks, { href: '/login', label: 'Sign in' }, { href: '/register', label: 'Get started' }].map((link) => (
              <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className={linkClass(link.href)}>
                {link.label}
              </Link>
            ))}
          </Container>
        </nav>
      ) : null}
    </header>
  );
}
