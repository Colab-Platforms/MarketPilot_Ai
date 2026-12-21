'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReelProject } from '@marketpilot/contracts';
import { Alert, Button, Skeleton, cn } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { IdeasSection } from './ideas-section';
import { PicturesBar } from './pictures-bar';
import { ReelStatusChip } from './reel-status-chip';
import { REEL_STEPS, ReelSteps, StoryboardSection, reelStage } from './storyboard-section';
import { useReel } from './reel-api';

function BackLink() {
  const t = useTranslations('reels.project');
  return (
    <Link
      href="/create/reels"
      className="inline-flex items-center gap-1 self-start text-label text-ink-secondary hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <ArrowLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
      {t('back')}
    </Link>
  );
}

function Header({
  reel,
  activeId,
  onSelectScene,
}: {
  reel: ReelProject;
  activeId?: string;
  onSelectScene: (id: string) => void;
}) {
  const t = useTranslations('reels');
  const chosen =
    reel.ideas.find((i) => i.id === reel.chosenIdeaId) ??
    (reel.status === 'storyboarding' && reel.ideas.length === 1 ? reel.ideas[0] : undefined);
  const title = chosen?.title ?? t('page.reelFor', { product: reel.productName });
  const editable = reel.status === 'storyboard_ready' && reel.scenes.length > 0;
  const header = useRef<HTMLDivElement>(null);
  const floatingBar = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState<number>();
  const stage = reelStage(reel);
  const activeIndex = reel.scenes.findIndex(({ id }) => id === activeId);

  useEffect(() => {
    const element = header.current;
    if (!editable || !element) return;

    const topbar = document.querySelector('header.sticky');
    const topbarHeight = topbar?.getBoundingClientRect().height ?? 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        const aboveTopbar =
          !entry.isIntersecting && entry.boundingClientRect.bottom <= topbarHeight;
        setHeaderHeight((height) =>
          aboveTopbar ? (height ?? entry.boundingClientRect.height) : undefined,
        );
      },
      { rootMargin: `-${topbarHeight}px 0px 0px 0px` },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [editable]);

  const floating = editable && headerHeight !== undefined;

  useEffect(() => {
    const bar = floatingBar.current;
    const project = bar?.closest<HTMLElement>('[data-reel-project]');
    if (!floating || !bar || !project) return;
    const update = () => {
      project.style.setProperty(
        '--reel-toolbar-bottom',
        `${Math.ceil(bar.getBoundingClientRect().bottom) + 12}px`,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      project.style.removeProperty('--reel-toolbar-bottom');
    };
  }, [floating]);

  function jumpToScene(id: string) {
    onSelectScene(id);
    requestAnimationFrame(() => {
      const editor = document.getElementById(`reel-scene-${id}`);
      if (!editor) return;
      editor.focus({ preventScroll: true });
      const offset = floatingBar.current?.getBoundingClientRect().bottom ?? 0;
      window.scrollBy(0, editor.getBoundingClientRect().top - offset - 16);
    });
  }

  return (
    <div
      ref={header}
      className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
      style={{ minHeight: floating ? headerHeight : undefined }}
    >
      <div className="flex min-w-0 flex-col gap-1 lg:flex-1">
        <h1 className="font-sans text-[24px] font-bold leading-tight tracking-tight lg:text-[28px]">
          {title}
        </h1>
        <p className="text-ink-secondary">
          {t('project.summary', {
            product: reel.productName,
            goal: t(`goals.${reel.goal}.label`),
            seconds: reel.lengthSeconds,
            language: t(`languages.${reel.language}`),
          })}
        </p>
      </div>
      {reel.status === 'storyboard_ready' ? (
        <div
          ref={floatingBar}
          className={cn(
            'min-w-0 lg:shrink-0',
            floating &&
              'fixed inset-x-0 top-[72px] z-20 border-b border-line bg-surface shadow-sm md:left-[64px] xl:left-[248px]',
          )}
        >
          <div
            className={cn(
              floating &&
                'mx-auto flex max-w-wide flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 md:px-8',
            )}
          >
            {floating ? (
              <>
                <div className="mr-auto hidden min-w-0 flex-1 md:block">
                  <p className="truncate text-label">{title}</p>
                  <p className="text-caption text-ink-secondary">
                    {t(`storyboard.steps.${REEL_STEPS[stage]}`)}
                  </p>
                </div>
                <nav
                  aria-label={t('scene.navigation')}
                  className="flex max-w-full items-center gap-1 overflow-x-auto"
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={t('scene.previous')}
                    disabled={activeIndex <= 0}
                    onClick={() => {
                      const previous = reel.scenes[activeIndex - 1];
                      if (previous) jumpToScene(previous.id);
                    }}
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                  </Button>
                  {reel.scenes.map((scene, index) => (
                    <Button
                      key={scene.id}
                      type="button"
                      size="sm"
                      className="shrink-0"
                      variant={scene.id === activeId ? 'primary' : 'secondary'}
                      aria-pressed={scene.id === activeId}
                      aria-label={t('scene.title', { number: index + 1 })}
                      onClick={() => jumpToScene(scene.id)}
                    >
                      {index + 1}
                    </Button>
                  ))}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={t('scene.next')}
                    disabled={activeIndex < 0 || activeIndex >= reel.scenes.length - 1}
                    onClick={() => {
                      const next = reel.scenes[activeIndex + 1];
                      if (next) jumpToScene(next.id);
                    }}
                  >
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Button>
                </nav>
              </>
            ) : null}
            <PicturesBar reel={reel} compact={floating} />
          </div>
        </div>
      ) : (
        <ReelStatusChip status={reel.status} />
      )}
    </div>
  );
}

export function ReelProjectPage({ id }: { id: string }) {
  const t = useTranslations('reels.project');
  const reel = useReel(id);
  const [selectedId, setSelectedId] = useState<string>();

  if (reel.isPending) {
    return (
      <div
        className="mx-auto flex w-full max-w-page flex-col gap-6"
        role="status"
        aria-live="polite"
      >
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-control w-1/2" />
        <Skeleton className="h-tile w-full" />
      </div>
    );
  }

  if (reel.isError) {
    const missing = reel.error instanceof ApiError && reel.error.status === 404;
    return (
      <div className="mx-auto flex w-full max-w-page flex-col gap-4">
        <BackLink />
        <Alert tone="danger">
          {missing ? t('missing') : t('loadError')}
          {missing ? null : (
            <button
              type="button"
              className="underline underline-offset-2"
              onClick={() => void reel.refetch()}
            >
              {t('tryAgain')}
            </button>
          )}
        </Alert>
      </div>
    );
  }

  const data = reel.data;
  const activeId = data.scenes.find((scene) => scene.id === selectedId)?.id ?? data.scenes[0]?.id;
  const hasStoryboard = data.chosenIdeaId !== null || data.status === 'storyboarding';

  return (
    <div data-reel-project className="mx-auto flex w-full max-w-wide flex-col gap-5">
      <div className="flex flex-col gap-4">
        <BackLink />
        <Header reel={data} activeId={activeId} onSelectScene={setSelectedId} />
        {data.message ? <Alert tone="info">{data.message}</Alert> : null}
      </div>

      {hasStoryboard ? (
        <section aria-label={t('storyboard')}>
          <StoryboardSection reel={data} activeId={activeId} onSelectScene={setSelectedId} />
        </section>
      ) : (
        <section aria-labelledby="ideas" className="flex flex-col gap-4">
          <ReelSteps stage={0} />
          <h2 id="ideas" className="text-heading">
            {t('pickIdea')}
          </h2>
          <IdeasSection reel={data} />
        </section>
      )}
    </div>
  );
}
