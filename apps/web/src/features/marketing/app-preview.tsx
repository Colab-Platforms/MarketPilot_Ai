import Image from 'next/image';

export type PreviewScreen = 'home' | 'plan' | 'create' | 'approve' | 'publish' | 'learn';

const desktopHeight: Record<PreviewScreen, number> = { home: 1025, plan: 1000, create: 1000, approve: 1000, publish: 1000, learn: 1000 };

const themes = [
  { name: 'light', className: '[html[data-theme=dark]_&]:hidden' },
  { name: 'dark', className: 'hidden [html[data-theme=dark]_&]:block' },
];

// Stills of the product screens: the phone capture below md, the desktop one inside a browser frame above it.
export function AppPreview({ screen, url, priority }: { screen: PreviewScreen; url: string; priority?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-canvas shadow-window">
      <div className="flex h-control items-center gap-2 bg-subtle px-3">
        <span className="size-3 rounded-full bg-muted" />
        <span className="size-3 rounded-full bg-muted" />
        <span className="size-3 rounded-full bg-muted" />
        <span className="mx-auto rounded-sm bg-canvas px-8 py-1 text-caption text-ink-tertiary">{url}</span>
      </div>
      {themes.map((theme) => (
        <div key={theme.name} className={theme.className}>
          <Image
            src={`/marketing/app/${screen}-${theme.name}-desktop.webp`}
            alt=""
            width={1800}
            height={desktopHeight[screen]}
            sizes="(min-width: 1280px) 900px, 100vw"
            priority={priority && theme.name === 'light'}
            className="hidden h-auto w-full md:block"
          />
          <Image
            src={`/marketing/app/${screen}-${theme.name}-mobile.webp`}
            alt=""
            width={487}
            height={873}
            sizes="(min-width: 768px) 1px, 100vw"
            className="h-auto w-full md:hidden"
          />
        </div>
      ))}
    </div>
  );
}
