'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { CalendarDays, CalendarRange, CheckCircle2, Circle, Facebook, Film, Image as ImageIcon, Instagram, Minus, Package, Plus } from 'lucide-react';
import { PLAN_FORMATS, PLAN_MAX_POSTS_PER_DAY, PLAN_PERIODS, type CreatePlanInput, type PlanFormat, type PlanPeriod, type PostPlatform } from '@marketpilot/contracts';
import { Alert, Button, ChoiceCard, Input, cn } from '@marketpilot/ui';
import { useProducts, useServices } from '@/features/profile/profile-api';
import { useConnections } from '@/features/publishing/connections-api';
import { ApiError } from '@/lib/api-client';
import { type usePlanCommand } from './planner-api';

export type PlanCommand = ReturnType<typeof usePlanCommand>;

// Every option is shown; only the ones the contract switches on can be picked.
const FORMATS = PLAN_FORMATS.map((f) => f.format);
const FORMAT_ENABLED = Object.fromEntries(PLAN_FORMATS.map((f) => [f.format, f.enabled])) as Record<PlanFormat, boolean>;
const PERIODS = PLAN_PERIODS.map((p) => p.period);
const PERIOD_ENABLED = Object.fromEntries(PLAN_PERIODS.map((p) => [p.period, p.enabled])) as Record<PlanPeriod, boolean>;
const PLATFORMS: PostPlatform[] = ['instagram', 'facebook'];
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
// A Monday, so the weekday labels run Monday to Sunday in any locale.
const REFERENCE_MONDAY = Date.UTC(2027, 0, 4);
const weekdayLabel = (index: number) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }).format(new Date(REFERENCE_MONDAY + index * 86_400_000));
const weekdayLong = (index: number) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' }).format(new Date(REFERENCE_MONDAY + index * 86_400_000));

// Connected platforms and the catalogue, read once and shared by the form and its footer.
export function usePlanOptions() {
  const connections = useConnections().data?.connections ?? [];
  const products = useProducts(true).data?.products ?? [];
  const services = useServices(true).data?.services ?? [];
  const connected = PLATFORMS.filter((p) => connections.some((c) => c.platform === p && c.status === 'connected'));
  return { connected, catalogue: [...products, ...services] };
}

// A labelled block. Labels are small and consistent; no helper text.
function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-label font-semibold text-ink">{label}</span>
      {children}
      {error ? <p role="alert" className="text-caption text-danger">{error}</p> : null}
    </div>
  );
}

// Rounded-square day cards: weekday on top, a check-circle below. No pill or capsule shape.
const dayCardClass = (selected: boolean) =>
  cn(
    'flex h-16 min-w-0 flex-col items-center justify-between rounded-md border px-1 py-2 transition-colors duration-fast',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
    selected ? 'border-accent bg-accent-subtle text-ink' : 'border-line bg-surface text-ink-tertiary hover:bg-subtle',
  );

const chipClass = (selected: boolean) =>
  cn(
    'inline-flex h-8 items-center rounded-full border px-3 text-caption font-medium transition-colors duration-fast',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
    selected ? 'border-accent bg-accent-subtle text-ink' : 'border-line-strong bg-surface text-ink-secondary hover:bg-subtle',
  );

// The settings for a new plan, in one compact block. Submitting creates the plan; the dialog's
// footer submits this form through its id.
export function PlanSettingsForm({ formId, command }: { formId: string; command: PlanCommand }) {
  const t = useTranslations('dashboard.planner');
  const { connected, catalogue } = usePlanOptions();

  const [format, setFormat] = useState<PlanFormat>('image');
  const [period, setPeriod] = useState<PlanPeriod>('week');
  const [postsPerDay, setPostsPerDay] = useState(1);
  const [postingDays, setPostingDays] = useState<number[]>([0, 2, 4]);
  const [time, setTime] = useState('18:00');
  const [allProducts, setAllProducts] = useState(true);
  const [productIds, setProductIds] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<PostPlatform[] | null>(null);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

  const chosenPlatforms = platforms ?? connected;
  const serverFields = command.error instanceof ApiError ? command.error.fields : {};
  const error = (key: string) => localErrors[key] ?? serverFields[key];

  const toggle = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (postingDays.length === 0) next.postingDays = t('needOneDay');
    if (!allProducts && productIds.length === 0) next.productIds = t('needOneProduct');
    if (chosenPlatforms.length === 0) next.platforms = t('needOnePlatform');
    setLocalErrors(next);
    if (Object.keys(next).length > 0) return;
    const settings: CreatePlanInput = {
      format,
      period,
      startDay: null,
      postsPerDay,
      postingDays,
      time,
      productIds: allProducts ? [] : productIds,
      platforms: chosenPlatforms,
    };
    command.mutate({ type: 'create', settings, idempotencyKey });
  }

  return (
    <form id={formId} onSubmit={submit} className="flex flex-col gap-5 p-5" noValidate>
      {command.isError ? <Alert tone="danger">{command.error.message}</Alert> : null}

      <div className="grid gap-5 md:grid-cols-2">
        <Field label={t('format')}>
          <div role="radiogroup" aria-label={t('format')} className="grid grid-cols-2 gap-3">
            {FORMATS.map((value) => (
              <ChoiceCard
                key={value}
                type="radio"
                name="plan-format"
                value={value}
                checked={format === value}
                disabled={!FORMAT_ENABLED[value]}
                onChange={() => setFormat(value)}
                title={t(value === 'image' ? 'imagePosts' : 'reels')}
                description={FORMAT_ENABLED[value] ? undefined : t('comingSoon')}
                icon={value === 'image' ? <ImageIcon className="size-4" strokeWidth={1.75} aria-hidden="true" /> : <Film className="size-4" strokeWidth={1.75} aria-hidden="true" />}
              />
            ))}
          </div>
        </Field>
        <Field label={t('period')}>
          <div role="radiogroup" aria-label={t('period')} className="grid grid-cols-2 gap-3">
            {PERIODS.map((value) => (
              <ChoiceCard
                key={value}
                type="radio"
                name="plan-period"
                value={value}
                checked={period === value}
                disabled={!PERIOD_ENABLED[value]}
                onChange={() => setPeriod(value)}
                title={t(value === 'week' ? 'oneWeek' : 'oneMonth')}
                description={PERIOD_ENABLED[value] ? undefined : t('comingSoon')}
                icon={value === 'week' ? <CalendarDays className="size-4" strokeWidth={1.75} aria-hidden="true" /> : <CalendarRange className="size-4" strokeWidth={1.75} aria-hidden="true" />}
              />
            ))}
          </div>
        </Field>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Field label={t('postsPerDay')} error={error('postsPerDay')}>
          <div className="flex h-control items-center gap-3" role="group" aria-label={t('postsPerDay')}>
            <Button type="button" variant="secondary" size="sm" aria-label={t('fewerPosts')} disabled={postsPerDay <= 1} onClick={() => setPostsPerDay((n) => Math.max(1, n - 1))}>
              <Minus className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </Button>
            <span className="min-w-8 text-center text-heading font-semibold tabular-nums text-ink" aria-live="polite">{postsPerDay}</span>
            <Button type="button" variant="secondary" size="sm" aria-label={t('morePosts')} disabled={postsPerDay >= PLAN_MAX_POSTS_PER_DAY} onClick={() => setPostsPerDay((n) => Math.min(PLAN_MAX_POSTS_PER_DAY, n + 1))}>
              <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </div>
        </Field>
        <Field label={t('time')} error={error('time')}>
          <Input id="plan-time" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
        </Field>
      </div>

      <Field label={t('postingDays')} error={error('postingDays')}>
        <div role="group" aria-label={t('postingDays')} className="grid grid-cols-7 gap-1 md:gap-2">
          {WEEKDAYS.map((index) => {
            const selected = postingDays.includes(index);
            return (
              <button
                key={index}
                type="button"
                aria-pressed={selected}
                aria-label={weekdayLong(index)}
                className={dayCardClass(selected)}
                onClick={() => setPostingDays((days) => toggle(days, index).sort((a, b) => a - b))}
              >
                <span className="text-caption font-semibold">{weekdayLabel(index)}</span>
                {selected ? (
                  <CheckCircle2 className="size-4 text-accent" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Circle className="size-4 text-ink-tertiary" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label={t('products')} error={error('productIds')}>
        <div className="flex flex-col gap-3">
          <ChoiceCard
            type="checkbox"
            name="all-products"
            checked={allProducts}
            onChange={(event) => setAllProducts(event.target.checked)}
            title={t('allProducts')}
            icon={<Package className="size-4" strokeWidth={1.75} aria-hidden="true" />}
          />
          {!allProducts ? (
            catalogue.length === 0 ? (
              <p className="text-caption text-ink-secondary">{t('noProducts')}</p>
            ) : (
              <div className="flex flex-wrap gap-2" role="group" aria-label={t('products')}>
                {catalogue.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={productIds.includes(item.id)}
                    className={chipClass(productIds.includes(item.id))}
                    onClick={() => setProductIds((ids) => toggle(ids, item.id))}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            )
          ) : null}
        </div>
      </Field>

      <Field label={t('platforms')} error={error('platforms')}>
        <div className="grid gap-3 md:grid-cols-2">
          {PLATFORMS.map((platform) => {
            const available = connected.includes(platform);
            return (
              <ChoiceCard
                key={platform}
                type="checkbox"
                name={`platform-${platform}`}
                disabled={!available}
                checked={chosenPlatforms.includes(platform)}
                onChange={(event) => setPlatforms(event.target.checked ? [...chosenPlatforms, platform] : chosenPlatforms.filter((p) => p !== platform))}
                title={platform === 'instagram' ? 'Instagram' : 'Facebook'}
                description={available ? t('connected') : t('notConnected')}
                icon={platform === 'instagram' ? <Instagram className="size-4" strokeWidth={1.75} aria-hidden="true" /> : <Facebook className="size-4" strokeWidth={1.75} aria-hidden="true" />}
              />
            );
          })}
        </div>
      </Field>
    </form>
  );
}

// The fixed footer of the popup: the one action, always visible.
export function PlanSettingsFooter({ formId, command }: { formId: string; command: PlanCommand }) {
  const t = useTranslations('dashboard.planner');
  const { connected } = usePlanOptions();
  return (
    <div className="flex justify-end">
      <Button type="submit" form={formId} size="lg" loading={command.isPending} disabled={connected.length === 0}>
        {t('createPlan')}
      </Button>
    </div>
  );
}
