'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { CalendarDays, CalendarRange, CheckCircle2, Circle, Facebook, Film, Image as ImageIcon, Instagram, Minus, Package, Plus, Sparkles } from 'lucide-react';
import {
  PLAN_DAYS,
  PLAN_FORMATS,
  PLAN_MAX_POSTS_PER_DAY,
  PLAN_PERIODS,
  planPeriodEnd,
  defaultPostingDates,
  planWeekDays,
  reconcilePostingDates,
  resizePlanTimes,
  type CreatePlanInput,
  type PlanFormat,
  type PlanPeriod,
  type PostPlatform,
} from '@marketpilot/contracts';
import { Alert, Button, ChoiceCard, Input, Select, cn } from '@marketpilot/ui';
import { useProducts, useServices } from '@/features/profile/profile-api';
import { useConnections } from '@/features/publishing/connections-api';
import { ApiError } from '@/lib/api-client';
import { type usePlanCommand } from './planner-api';
import { dayOfMonthLabel, longDayLabel, shortWeekdayLabel, weekdayLongLabel } from './plan-format';

export type PlanCommand = ReturnType<typeof usePlanCommand>;

// Every option is shown; only the ones the contract switches on can be picked.
const FORMATS = PLAN_FORMATS.map((f) => f.format);
const FORMAT_ENABLED = Object.fromEntries(PLAN_FORMATS.map((f) => [f.format, f.enabled])) as Record<PlanFormat, boolean>;
const PERIODS = PLAN_PERIODS.map((p) => p.period);
const PERIOD_ENABLED = Object.fromEntries(PLAN_PERIODS.map((p) => [p.period, p.enabled])) as Record<PlanPeriod, boolean>;
const PLATFORMS: PostPlatform[] = ['instagram', 'facebook'];
// The option for a post with no product: a brand post, made from the business itself.
const NO_PRODUCT = '__none__';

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

// The settings for a new plan, in one compact block. Submitting creates the plan; the dialog's
// footer submits this form through its id.
// `today` is the brand's today: the earliest day a plan can start.
export function PlanSettingsForm({ formId, command, today }: { formId: string; command: PlanCommand; today: string }) {
  const t = useTranslations('dashboard.planner');
  const { connected, catalogue } = usePlanOptions();

  const [format, setFormat] = useState<PlanFormat>('image');
  const [period, setPeriod] = useState<PlanPeriod>('week');
  const [postsPerDay, setPostsPerDay] = useState(1);
  // The posting days are calendar dates in the week shown below; they start on the default Monday, Wednesday and Friday.
  const [postingDates, setPostingDates] = useState<string[]>(() => defaultPostingDates(today));
  // One time for each post a day; changing the count keeps the times already chosen.
  const [times, setTimes] = useState<string[]>(['18:00']);
  // The start day: today unless the owner picks a later one.
  const [startDay, setStartDay] = useState<string | null>(null);
  const start = startDay ?? today;
  // Moving the start day keeps the chosen dates that are still in the week, and drops the rest.
  const changeStart = (value: string | null) => {
    setStartDay(value);
    setPostingDates((current) => reconcilePostingDates(current, value ?? today));
  };
  // Who picks each post's product: AI, or the owner for every post.
  const [productMode, setProductMode] = useState<'ai' | 'manual'>('ai');
  // The owner's choice for each post, keyed by its day and time: a product id, NO_PRODUCT, or nothing yet.
  const [postProducts, setPostProducts] = useState<Record<string, string>>({});
  // A day whose posts have their own times, when a post's time was changed on that day.
  const [dayTimes, setDayTimes] = useState<Record<string, string[]>>({});
  const [platforms, setPlatforms] = useState<PostPlatform[] | null>(null);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

  const chosenPlatforms = platforms ?? connected;
  const serverFields = command.error instanceof ApiError ? command.error.fields : {};
  const error = (key: string) => localErrors[key] ?? serverFields[key];

  const toggle = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  const changePosts = (count: number) => {
    setPostsPerDay(count);
    setTimes((current) => resizePlanTimes(current, count));
    setDayTimes({});
  };
  const setTimeAt = (index: number, value: string) => setTimes((current) => current.map((time, i) => (i === index ? value : time)));
  // The products a post may be given: everything in the catalogue, or only the ones picked above.
  const productPool = catalogue;
  const poolIds = new Set(productPool.map((item) => item.id));
  // Every post of the plan, in day and time order.
  const sortedTimes = [...times].sort();
  // The times of one day: its own when it has been changed, otherwise the plan's.
  const timesOf = (day: string): string[] => {
    const own = dayTimes[day];
    return own && own.length === postsPerDay ? [...own].sort() : sortedTimes;
  };
  const postSlots = [...postingDates].sort().flatMap((day) => timesOf(day).map((time) => ({ day, time })));
  // Changing a post's time on one day moves that post's product choice with it.
  const setPostTime = (day: string, index: number, value: string) => {
    const current = timesOf(day);
    const oldTime = current[index];
    if (oldTime === undefined || oldTime === value) return;
    setDayTimes((existing) => ({ ...existing, [day]: current.map((time, i) => (i === index ? value : time)) }));
    setPostProducts((existing) => {
      const next = { ...existing };
      const choice = next[`${day} ${oldTime}`];
      delete next[`${day} ${oldTime}`];
      if (choice !== undefined) next[`${day} ${value}`] = choice;
      return next;
    });
  };
  // The owner's choice for a post, or undefined while none has been made. A product that has left the catalogue is no choice.
  const choiceOf = (day: string, time: string): string | undefined => {
    const id = postProducts[`${day} ${time}`];
    return id === NO_PRODUCT || (id && poolIds.has(id)) ? id : undefined;
  };
  const productOfPost = (day: string, time: string): string | null => {
    const choice = choiceOf(day, time);
    return choice && choice !== NO_PRODUCT ? choice : null;
  };
  const setPostProduct = (keys: string[], value: string) =>
    setPostProducts((current) => {
      const next = { ...current };
      for (const key of keys) next[key] = value;
      return next;
    });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (productMode === 'manual' && postSlots.some((slot) => choiceOf(slot.day, slot.time) === undefined)) {
      next.assignments = t('chooseEveryPost');
    }
    if (chosenPlatforms.length === 0) next.platforms = t('needOnePlatform');
    if (start < today) next.startDay = t('pastStart');
    else if (postingDates.length === 0) next.postingDates = t('needOneDay');
    if (times.some((time) => !time)) next.times = t('needTime');
    else if (postSlots.some((slot, i) => i > 0 && postSlots[i - 1]!.day === slot.day && postSlots[i - 1]!.time === slot.time)) next.assignments = t('sameTime');
    else if (new Set(times).size !== times.length) next.times = t('sameTime');
    setLocalErrors(next);
    if (Object.keys(next).length > 0) return;
    const settings: CreatePlanInput = {
      format,
      period,
      startDay: start,
      postsPerDay,
      postingDates: [...postingDates].sort(),
      times,
      // Manual mode derives the plan's products from its posts; AI mode takes none.
      productIds: [],
      productMode,
      ...(productMode === 'manual'
        ? { assignments: postSlots.map((slot) => ({ day: slot.day, time: slot.time, productId: productOfPost(slot.day, slot.time) })) }
        : {}),
      // Only the days whose times were changed are sent; the others use the plan's times.
      dayTimes: Object.entries(dayTimes)
        .filter(([day, own]) => postingDates.includes(day) && own.length === postsPerDay)
        .map(([day, own]) => ({ day, times: [...own].sort() })),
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

      <Field label={t('startQuestion')} error={error('startDay')}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t('startDate')}>
              <Input type="date" min={today} value={start} onChange={(event) => changeStart(event.target.value || null)} />
            </Field>
          </div>
          <div className="flex flex-col gap-1 rounded-lg border border-line bg-subtle p-3 text-caption text-ink-secondary" aria-live="polite">
            <p>{t('startsOn')}: {longDayLabel(start)}</p>
            <p>{t('endsOn')}: {longDayLabel(planPeriodEnd(start))}</p>
            <p>{t('duration')}: {t('durationDays', { count: PLAN_DAYS })}</p>
            {postingDates.length === 0 ? <p className="text-danger">{t('noPostingDay')}</p> : null}
            {start === today ? <p>{t('todayNote')}</p> : null}
          </div>
        </div>
      </Field>

      <div className="grid gap-5 md:grid-cols-2">
        <Field label={t('postsPerDay')} error={error('postsPerDay')}>
          <div className="flex h-control items-center gap-3" role="group" aria-label={t('postsPerDay')}>
            <Button type="button" variant="secondary" size="sm" aria-label={t('fewerPosts')} disabled={postsPerDay <= 1} onClick={() => changePosts(Math.max(1, postsPerDay - 1))}>
              <Minus className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </Button>
            <span className="min-w-8 text-center text-heading font-semibold tabular-nums text-ink" aria-live="polite">{postsPerDay}</span>
            <Button type="button" variant="secondary" size="sm" aria-label={t('morePosts')} disabled={postsPerDay >= PLAN_MAX_POSTS_PER_DAY} onClick={() => changePosts(Math.min(PLAN_MAX_POSTS_PER_DAY, postsPerDay + 1))}>
              <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </div>
        </Field>
        <Field label={postsPerDay === 1 ? t('time') : t('postTimes')} error={error('times')}>
          <div className={cn('grid gap-3', postsPerDay > 1 && 'grid-cols-2')}>
            {times.map((time, index) => (
              <div key={index} className="flex flex-col gap-1">
                {postsPerDay > 1 ? <span className="text-caption text-ink-tertiary">{t('postTime', { number: index + 1 })}</span> : null}
                <Input
                  id={index === 0 ? 'plan-time' : `plan-time-${index + 1}`}
                  type="time"
                  aria-label={postsPerDay > 1 ? t('postTime', { number: index + 1 }) : t('time')}
                  value={time}
                  onChange={(event) => setTimeAt(index, event.target.value)}
                />
              </div>
            ))}
          </div>
        </Field>
      </div>

      <Field label={t('postingDays')} error={error('postingDates')}>
        <div role="group" aria-label={t('postingDays')} className="grid grid-cols-7 gap-1 md:gap-2">
          {planWeekDays(start).map((day) => {
            const selected = postingDates.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={selected}
                aria-label={longDayLabel(day)}
                className={dayCardClass(selected)}
                onClick={() => setPostingDates((dates) => toggle(dates, day).sort())}
              >
                <span className="text-caption font-semibold">{shortWeekdayLabel(day)}</span>
                <span className="text-caption tabular-nums text-ink-secondary">{dayOfMonthLabel(day)}</span>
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

      <Field label={t('productsQuestion')} error={error('assignments')}>
        <div role="radiogroup" aria-label={t('productsQuestion')} className="grid grid-cols-2 gap-3">
          <ChoiceCard
            type="radio"
            name="plan-products"
            value="ai"
            checked={productMode === 'ai'}
            onChange={() => setProductMode('ai')}
            title={t('productModeAi')}
            description={t('productModeAiHelp')}
            icon={<Sparkles className="size-4" strokeWidth={1.75} aria-hidden="true" />}
          />
          <ChoiceCard
            type="radio"
            name="plan-products"
            value="manual"
            checked={productMode === 'manual'}
            onChange={() => setProductMode('manual')}
            title={t('productModeManual')}
            description={t('productModeManualHelp')}
            icon={<Package className="size-4" strokeWidth={1.75} aria-hidden="true" />}
          />
        </div>
      </Field>

      {productMode === 'manual' ? (
        <div className="flex flex-col gap-3">
          {[...postingDates].sort().map((day) => (
            <details key={day} className="rounded-lg border border-line bg-surface">
              <summary className="cursor-pointer px-3 py-2 text-body font-semibold">
                {longDayLabel(day)} · {t('postsCount', { count: sortedTimes.length })}
              </summary>
              <div className="flex flex-col gap-3 border-t border-line p-3">
                {timesOf(day).map((time, index) => {
                  const choice = choiceOf(day, time);
                  return (
                    <div key={`${index}-${time}`} className="flex flex-col gap-2">
                      <span className="text-body">{`${weekdayLongLabel(day)} — ${t('postTime', { number: index + 1 })}`}</span>
                      <div className="flex items-center gap-3">
                        <Input
                          type="time"
                          className="w-auto shrink-0"
                          aria-label={`${weekdayLongLabel(day)} ${t('postTime', { number: index + 1 })} ${t('time')}`}
                          value={time}
                          onChange={(event) => event.target.value && setPostTime(day, index, event.target.value)}
                        />
                        <Select
                          aria-label={`${weekdayLongLabel(day)} ${t('postTime', { number: index + 1 })} ${t('product')}`}
                          className="min-w-0 flex-1"
                          value={choice ?? ''}
                          onChange={(event) => setPostProduct([`${day} ${time}`], event.target.value)}
                        >
                          <option value="">{t('chooseProduct')}</option>
                          <option value={NO_PRODUCT}>{t('noProduct')}</option>
                          {productPool.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                  );
                })}
              </div>
            </details>
          ))}
        </div>
      ) : null}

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
