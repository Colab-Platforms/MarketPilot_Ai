import Link from 'next/link';

export function SampleNotice() {
  return (
    <div
      role="note"
      className="col-span-12 flex flex-col items-start gap-3 rounded-xl md:flex-row md:items-center md:gap-4 border border-dashed border-line-strong bg-surface px-5 py-4"
    >
      <p className="min-w-0 flex-1 text-body text-ink-secondary">
        <b className="font-semibold text-ink">These are sample numbers.</b> Connect Instagram or Facebook and these tiles
        fill with your real reach, interactions and best times.
      </p>
      <Link
        href="/settings#channels"
        className="inline-flex min-h-touch items-center rounded-lg border border-line-strong bg-surface px-4 text-body font-semibold hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        Connect a channel
      </Link>
    </div>
  );
}
