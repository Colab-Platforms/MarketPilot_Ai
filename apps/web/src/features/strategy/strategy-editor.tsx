'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';
import {
  MAX_CAROUSELS_PER_MONTH,
  MAX_PIECES_PER_WEEK,
  MAX_PILLARS,
  MAX_REELS_PER_MONTH,
  MAX_THEMES,
  MIN_PILLARS,
  PILLAR_CATEGORIES,
  PILLAR_CATEGORY_INFO,
  PILLAR_GROUPS,
  estimateMonthlyCredits,
  type BrandStrategy,
  type EditStrategy,
  type PillarCategory,
  type StrategyDocument,
} from '@marketpilot/contracts';
import { Alert, Button, Card, Checkbox, Field, FieldGroup, Input, Select } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { useApproveStrategy, useEditStrategy } from './strategy-api';
import { WEEKDAYS } from './strategy-text';

interface Row {
  id: string;
  key?: string;
  name: string;
  category: PillarCategory;
  themes: string;
  imagesPerWeek: number;
  reelsPerMonth: number;
  carouselsPerMonth: number;
  active: boolean;
  paused: boolean;
}

const rowsOf = (document: StrategyDocument): Row[] =>
  document.pillars.map((p) => ({
    id: p.key,
    key: p.key,
    name: p.name,
    category: p.category,
    themes: p.themes.join(', '),
    imagesPerWeek: p.imagesPerWeek,
    reelsPerMonth: p.reelsPerMonth,
    carouselsPerMonth: p.carouselsPerMonth,
    active: p.active,
    paused: p.missing.length > 0,
  }));

const whole = (value: string, max: number) => Math.min(max, Math.max(0, Math.round(Number(value)) || 0));

interface EditorProps {
  strategy: BrandStrategy;
  document: StrategyDocument;
  monthlyCredits: number | null;
  reelsIncluded: boolean;
}

// The owner's changes to a draft, then approval. Mounted per revision, so a save refills it.
export function StrategyEditor({ strategy, document, monthlyCredits, reelsIncluded }: EditorProps) {
  const t = useTranslations('strategy');
  const [rows, setRows] = useState(() => rowsOf(document));
  const [days, setDays] = useState(document.postingDays);
  const [dirty, setDirty] = useState(false);
  const save = useEditStrategy();
  const approve = useApproveStrategy();

  const change = (id: string, patch: Partial<Row>) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    setDirty(true);
  };
  const credits = estimateMonthlyCredits(rows.map((row) => ({ ...row, key: row.id, running: row.active && !row.paused })));
  const complete = days.length > 0 && rows.every((row) => row.name.trim());
  const failure = save.error ?? approve.error;

  const edit = (): EditStrategy => ({
    revision: strategy.revision,
    postingDays: days,
    pillars: rows.map(({ key, name, category, themes, imagesPerWeek, reelsPerMonth, carouselsPerMonth, active }) => ({
      ...(key && { key }),
      name: name.trim(),
      category,
      themes: themes
        .split(',')
        .map((theme) => theme.trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, MAX_THEMES),
      imagesPerWeek,
      reelsPerMonth,
      carouselsPerMonth,
      active,
    })),
  });

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-heading">{t('editor.title')}</h2>
        <p className="text-body text-ink-secondary">{t('editor.help')}</p>
      </div>

      <ul className="flex list-none flex-col gap-3">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-col gap-3 rounded-md border border-line p-4">
            <div className="grid gap-3 md:grid-cols-2">
              <Field label={t('editor.name')}>
                <Input value={row.name} maxLength={40} onChange={(e) => change(row.id, { name: e.target.value })} />
              </Field>
              <Field label={t('editor.type')}>
                <Select value={row.category} onChange={(e) => change(row.id, { category: e.target.value as PillarCategory })}>
                  {PILLAR_GROUPS.map((group) => (
                    <optgroup key={group} label={t(`document.group.${group}`)}>
                      {PILLAR_CATEGORIES.filter((id) => PILLAR_CATEGORY_INFO[id].group === group).map((id) => (
                        <option key={id} value={id}>
                          {t(`document.category.${id}`)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label={t('editor.themes')} helper={t('form.commas')}>
              <Input value={row.themes} onChange={(e) => change(row.id, { themes: e.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Field label={t('editor.images')}>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_PIECES_PER_WEEK}
                  value={row.imagesPerWeek}
                  onChange={(e) => change(row.id, { imagesPerWeek: whole(e.target.value, MAX_PIECES_PER_WEEK) })}
                />
              </Field>
              <Field label={t('editor.carousels')}>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_CAROUSELS_PER_MONTH}
                  value={row.carouselsPerMonth}
                  onChange={(e) => change(row.id, { carouselsPerMonth: whole(e.target.value, MAX_CAROUSELS_PER_MONTH) })}
                />
              </Field>
              <Field label={t('editor.reels')} helper={reelsIncluded ? undefined : t('editor.noReels')}>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_REELS_PER_MONTH}
                  disabled={!reelsIncluded}
                  value={row.reelsPerMonth}
                  onChange={(e) => change(row.id, { reelsPerMonth: whole(e.target.value, MAX_REELS_PER_MONTH) })}
                />
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex min-h-touch cursor-pointer items-center gap-2 text-body">
                <Checkbox checked={row.active} onChange={() => change(row.id, { active: !row.active })} />
                {t('editor.active')}
              </label>
              <Button
                variant="ghost"
                className="min-h-touch text-ink-secondary"
                disabled={rows.length <= MIN_PILLARS}
                aria-label={t('editor.removeAria', { name: row.name })}
                onClick={() => {
                  setRows((current) => current.filter((r) => r.id !== row.id));
                  setDirty(true);
                }}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                {t('editor.remove')}
              </Button>
            </div>
            {row.paused ? <p className="text-caption text-warning">{t('editor.paused')}</p> : null}
          </li>
        ))}
      </ul>

      <Button
        variant="secondary"
        className="min-h-touch self-start"
        disabled={rows.length >= MAX_PILLARS}
        onClick={() => {
          setRows((current) => [
            ...current,
            { id: crypto.randomUUID(), name: '', category: 'educational', themes: '', imagesPerWeek: 1, reelsPerMonth: 0, carouselsPerMonth: 0, active: true, paused: false },
          ]);
          setDirty(true);
        }}
      >
        {t('editor.add')}
      </Button>

      <FieldGroup legend={t('form.postingDays')}>
        <div className="flex flex-wrap gap-x-4">
          {WEEKDAYS.map((day) => (
            <label key={day} className="flex min-h-touch cursor-pointer items-center gap-2 text-body">
              <Checkbox
                checked={days.includes(day)}
                onChange={() => {
                  setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day]));
                  setDirty(true);
                }}
              />
              {t(`form.days.${day}`)}
            </label>
          ))}
        </div>
      </FieldGroup>

      <p className="text-body" role="status">
        {t('document.credits', { count: credits })}
      </p>
      {monthlyCredits !== null && credits > monthlyCredits ? (
        <Alert tone="warning">{t('editor.overCredits', { count: monthlyCredits })}</Alert>
      ) : null}
      {failure ? <Alert tone="danger">{failure instanceof ApiError ? failure.message : t('page.actionFailed')}</Alert> : null}

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="secondary"
          className="min-h-touch"
          disabled={!dirty || !complete}
          loading={save.isPending}
          onClick={() => save.mutate({ id: strategy.id, edit: edit() })}
        >
          {t('editor.save')}
        </Button>
        <Button
          className="min-h-touch"
          disabled={dirty}
          loading={approve.isPending}
          onClick={() => approve.mutate({ id: strategy.id, revision: strategy.revision })}
        >
          {t('editor.approve')}
        </Button>
      </div>
      {dirty ? <p className="text-caption text-ink-secondary">{t('editor.saveFirst')}</p> : null}
    </Card>
  );
}
