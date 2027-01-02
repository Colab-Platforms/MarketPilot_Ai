'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  Copy,
  Frame,
  ImageIcon,
  MessageSquareText,
  Package,
  Sparkles,
  Stamp,
  Type,
  CaseSensitive,
} from 'lucide-react';
import {
  BRIEF_MAX_CHARS,
  BRIEF_MIN_CHARS,
  BUTTON_TEXT_MAX_CHARS,
  CAROUSEL_DEFAULT_SLIDES,
  CAROUSEL_MAX_SLIDES,
  CAROUSEL_MIN_SLIDES,
  HEADLINE_MAX_CHARS,
  IMAGE_DESIGNS,
  IMAGE_FONT_STYLES,
  FONT_NAME_MAX_CHARS,
  IMAGE_FORMATS,
  MAX_IMAGE_VARIANTS,
  SUBHEADING_MAX_CHARS,
  type CreateImageGenerationInput,
  type ImageDesign,
  type ImageFontStyle,
  type ImageFormat,
  type ImageGenerationList,
  type PostPrefill,
} from '@marketpilot/contracts';
import { Alert, Button, Field, Input, SegmentedControl, Textarea } from '@marketpilot/ui';
import {
  ChoiceList,
  SettingRow,
  SettingSwitch,
  SettingsGroup,
  SettingsPanel,
} from './settings-panel';
import type { CreatePrefill } from './create-prefill';
import { IdeaSeedNote, type IdeaSeed } from './idea-seed';
import type { OfferingChoice } from './use-offerings';

const NO_PRODUCT = '';
const VARIANT_OPTIONS = Array.from({ length: MAX_IMAGE_VARIANTS }, (_, i) => ({
  value: String(i + 1),
  label: String(i + 1),
}));

const SLIDE_OPTIONS = Array.from({ length: CAROUSEL_MAX_SLIDES - CAROUSEL_MIN_SLIDES + 1 }, (_, i) => ({
  value: String(CAROUSEL_MIN_SLIDES + i),
  label: String(CAROUSEL_MIN_SLIDES + i),
}));
type PostKind = 'single' | 'carousel';

const AUTO_FONT = 'auto';
const OTHER_FONT = 'other';
type FontChoice = ImageFontStyle | typeof AUTO_FONT | typeof OTHER_FONT;
const FONT_CHOICES: FontChoice[] = [AUTO_FONT, ...IMAGE_FONT_STYLES.map((f) => f.value), OTHER_FONT];
const listedFont = (value: FontChoice): ImageFontStyle | null =>
  value === AUTO_FONT || value === OTHER_FONT ? null : value;
const namedFont = (value: FontChoice, name: string): string | null =>
  value === OTHER_FONT ? name.trim() || null : null;

function FontNameField({ label, value, onChange }: { label: string; value: string; onChange: (name: string) => void }) {
  const t = useTranslations('create.form');
  return (
    <Field label={label} helper={t('fontNameHelper')}>
      <Input value={value} maxLength={FONT_NAME_MAX_CHARS} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

type RowId = 'product' | 'words' | 'font' | 'brief' | 'design' | 'format' | 'count';

interface ImageFormProps {
  offerings: OfferingChoice[];
  defaults: ImageGenerationList['defaults'];
  submitting: boolean;
  error: string | null;
  fieldErrors: Record<string, string>;
  onSubmit: (body: CreateImageGenerationInput) => void;
  // Starting values when the owner came from a product.
  prefill?: CreatePrefill | null;
  // A daily idea the owner chose; its settings replace the current ones.
  seed?: IdeaSeed<PostPrefill> | null;
  onClearSeed?: () => void;
}

export function ImageForm({
  offerings,
  defaults,
  submitting,
  error,
  fieldErrors,
  onSubmit,
  prefill = null,
  seed = null,
  onClearSeed,
}: ImageFormProps) {
  const t = useTranslations('create.form');
  const tc = useTranslations('create');
  const [open, setOpen] = useState<RowId | null>('brief');
  const [brief, setBrief] = useState(() => {
    const name = offerings.find((o) => o.id === prefill?.productId)?.name;
    if (!prefill || !name) return '';
    const text = prefill.offer
      ? t('offerBrief', { name, offer: prefill.offer })
      : t('productBrief', { name });
    return text.slice(0, BRIEF_MAX_CHARS);
  });
  const [format, setFormat] = useState<ImageFormat>('square');
  const [design, setDesign] = useState<ImageDesign>(defaults.design);
  const [productId, setProductId] = useState(prefill?.productId ?? NO_PRODUCT);
  const [headline, setHeadline] = useState('');
  const [subheading, setSubheading] = useState('');
  const [buttonText, setButtonText] = useState('');
  const [showLogo, setShowLogo] = useState(defaults.design !== 'photo');
  const [variants, setVariants] = useState('2');
  const [kind, setKind] = useState<PostKind>('single');
  const [slides, setSlides] = useState(String(CAROUSEL_DEFAULT_SLIDES));
  const carousel = kind === 'carousel';
  const [headlineFont, setHeadlineFont] = useState<FontChoice>(AUTO_FONT);
  const [subheadingFont, setSubheadingFont] = useState<FontChoice>(AUTO_FONT);
  const [headlineFontName, setHeadlineFontName] = useState('');
  const [subheadingFontName, setSubheadingFontName] = useState('');
  const [briefTouched, setBriefTouched] = useState(false);

  const briefLength = brief.trim().length;
  const briefProblem =
    briefLength < BRIEF_MIN_CHARS
      ? t('briefTooShort', { min: BRIEF_MIN_CHARS })
      : undefined;
  const briefError = (briefTouched ? briefProblem : undefined) ?? fieldErrors.brief;
  const offering = offerings.find((o) => o.id === productId);
  const designItems = IMAGE_DESIGNS.map((d) => ({
    value: d.value,
    label: tc(`designs.${d.value}.label`),
    hint: tc(`designs.${d.value}.hint`),
  }));
  const formatItems = IMAGE_FORMATS.map((f) => ({
    value: f.value,
    label: tc(`formats.${f.value}.label`),
    hint: tc(`formats.${f.value}.use`),
  }));
  const fontItems = FONT_CHOICES.map((value) => ({
    value,
    label: tc(`fonts.${value}.label`),
    hint: tc(`fonts.${value}.hint`),
  }));
  const fontLabel = (value: FontChoice, name: string) =>
    (value === OTHER_FONT && name.trim()) || tc(`fonts.${value}.label`);
  const toggle = (id: RowId) => setOpen((current) => (current === id ? null : id));
  const wordsError = fieldErrors.headline ?? fieldErrors.subheading ?? fieldErrors.buttonText;

  // Using an idea replaces the settings with its own; the owner can still change any of them.
  // Only a new seed applies, so a refetch of the catalogue never overwrites their edits.
  const offeringIds = offerings.map((o) => o.id).join(',');
  useEffect(() => {
    if (!seed) return;
    const idea = seed.prefill;
    setBrief(idea.brief);
    setHeadline(idea.headline ?? '');
    setSubheading('');
    setButtonText('');
    if (idea.design) {
      setDesign(idea.design);
      setShowLogo(idea.design !== 'photo');
    }
    setFormat(idea.format);
    setKind(idea.slides ? 'carousel' : 'single');
    if (idea.slides) setSlides(String(idea.slides));
    setProductId(
      idea.productId && offeringIds.split(',').includes(idea.productId)
        ? idea.productId
        : NO_PRODUCT,
    );
    setBriefTouched(false);
    setOpen('brief');
  }, [seed?.id]);

  function chooseKind(next: PostKind) {
    setKind(next);
    // Instagram crops every slide to the first one's shape, and 4:5 takes the most screen.
    if (next === 'carousel') setFormat('portrait');
  }

  function chooseDesign(next: ImageDesign) {
    setDesign(next);
    setShowLogo(next !== 'photo');
  }

  function reset() {
    setBrief('');
    setFormat('square');
    chooseDesign(defaults.design);
    setProductId(NO_PRODUCT);
    setHeadline('');
    setSubheading('');
    setButtonText('');
    setVariants('2');
    setKind('single');
    setSlides(String(CAROUSEL_DEFAULT_SLIDES));
    setHeadlineFont(AUTO_FONT);
    setSubheadingFont(AUTO_FONT);
    setHeadlineFontName('');
    setSubheadingFontName('');
    setBriefTouched(false);
    setOpen('brief');
    onClearSeed?.();
  }

  function submit() {
    setBriefTouched(true);
    if (briefProblem) {
      setOpen('brief');
      return;
    }
    onSubmit({
      brief: brief.trim(),
      format,
      design: carousel ? 'designed' : design,
      productId: productId || null,
      headline: headline.trim() || null,
      subheading: !carousel && design !== 'photo' ? subheading.trim() || null : null,
      buttonText: !carousel && design === 'designed' ? buttonText.trim() || null : null,
      showLogo: defaults.hasLogo && showLogo,
      variants: carousel ? 1 : Number(variants),
      slides: carousel ? Number(slides) : null,
      headlineFont: listedFont(headlineFont),
      subheadingFont: design === 'photo' ? null : listedFont(subheadingFont),
      headlineFontName: namedFont(headlineFont, headlineFontName),
      subheadingFontName: design === 'photo' ? null : namedFont(subheadingFont, subheadingFontName),
    });
  }

  return (
    <SettingsPanel
      title={t('title')}
      description={t('description')}
      onReset={reset}
      onSubmit={submit}
      note={carousel ? t('carouselNote', { count: Number(slides) }) : t('note', { count: Number(variants) })}
      action={
        <>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Button type="submit" size="lg" loading={submitting} className="w-full">
            <Sparkles className="size-5" strokeWidth={2} aria-hidden="true" />
            {carousel ? t('generateCarousel') : t('generate', { count: Number(variants) })}
          </Button>
        </>
      }
    >
      {seed ? <IdeaSeedNote title={seed.title} onClear={onClearSeed} /> : null}
      <SettingsGroup label={t('groups.content')}>
        <SegmentedControl
          label={t('postType')}
          options={[
            { value: 'single', label: t('postTypeSingle') },
            { value: 'carousel', label: t('postTypeCarousel') },
          ]}
          value={kind}
          onChange={chooseKind}
        />
        <SettingRow
          icon={MessageSquareText}
          label={t('shows')}
          value={brief.trim() || t('showsRequired')}
          placeholder={!brief.trim()}
          error={briefError}
          open={open === 'brief'}
          onToggle={() => toggle('brief')}
        >
          <Field
            label={t('showsLabel')}
            hideLabel
            helper={t('showsHelper', { length: briefLength, max: BRIEF_MAX_CHARS })}
            error={briefError}
          >
            <Textarea
              value={brief}
              maxLength={BRIEF_MAX_CHARS}
              rows={4}
              onChange={(e) => setBrief(e.target.value)}
              onBlur={() => setBriefTouched(true)}
            />
          </Field>
        </SettingRow>

        {offerings.length > 0 ? (
          <SettingRow
            icon={Package}
            label={t('product')}
            value={offering ? offering.name : t('productNone')}
            placeholder={!offering}
            error={fieldErrors.productId}
            open={open === 'product'}
            onToggle={() => toggle('product')}
            floating
          >
            <ChoiceList
              label={t('product')}
              value={productId}
              onChange={(id) => {
                setProductId(id);
                setOpen(null);
              }}
              items={[
                { value: NO_PRODUCT, label: t('productNoSpecific') },
                ...offerings.map((o) => ({
                  value: o.id,
                  label: o.name,
                  hint:
                    o.kind === 'service'
                      ? t('serviceHint')
                      : t(o.hasPhotos ? 'productPhotos' : 'productNoPhotos'),
                })),
              ]}
            />
          </SettingRow>
        ) : null}

        <SettingRow
          icon={Type}
          label={t('words')}
          value={
            headline.trim()
              ? `“${headline.trim()}”`
              : !carousel && design === 'photo'
                ? t('wordsNoText')
                : t('wordsWeWrite')
          }
          placeholder={!headline.trim()}
          error={wordsError}
          open={open === 'words'}
          onToggle={() => toggle('words')}
        >
          <Field label={carousel ? t('coverHeadline') : t('headline')} optional error={fieldErrors.headline}>
            <Input
              value={headline}
              maxLength={HEADLINE_MAX_CHARS}
              onChange={(e) => setHeadline(e.target.value)}
            />
          </Field>
          {!carousel && design !== 'photo' ? (
            <Field
              label={t('subheading')}
              optional
              helper={t('subheadingHelper')}
              error={fieldErrors.subheading}
            >
              <Input
                value={subheading}
                maxLength={SUBHEADING_MAX_CHARS}
                onChange={(e) => setSubheading(e.target.value)}
              />
            </Field>
          ) : null}
          {!carousel && design === 'designed' ? (
            <Field
              label={t('buttonText')}
              optional
              helper={t('buttonHelper')}
              error={fieldErrors.buttonText}
            >
              <Input
                value={buttonText}
                maxLength={BUTTON_TEXT_MAX_CHARS}
                onChange={(e) => setButtonText(e.target.value)}
              />
            </Field>
          ) : null}
          <span className="text-caption text-ink-secondary">
            {carousel ? t('carouselWords') : `${t('printedExactly')} ${design === 'photo' ? t('leaveEmptyPhoto') : t('leaveEmptyWrite')}`}
          </span>
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup label={t('groups.look')}>
        {carousel ? null : (
          <>
            <SettingRow
              icon={ImageIcon}
              label={t('style')}
              value={tc(`designs.${design}.label`)}
              open={open === 'design'}
              onToggle={() => toggle('design')}
            >
              <ChoiceList label={t('style')} items={designItems} value={design} onChange={chooseDesign} />
            </SettingRow>
            <SettingRow
              icon={CaseSensitive}
              label={t('fontStyle')}
              value={
                design === 'photo'
                  ? fontLabel(headlineFont, headlineFontName)
                  : t('fontSummary', {
                      heading: fontLabel(headlineFont, headlineFontName),
                      subheading: fontLabel(subheadingFont, subheadingFontName),
                    })
              }
              open={open === 'font'}
              onToggle={() => toggle('font')}
            >
              <span className="text-label text-ink-secondary">{t('heading')}</span>
              <ChoiceList
                label={t('headingFontStyle')}
                items={fontItems}
                value={headlineFont}
                onChange={setHeadlineFont}
              />
              {headlineFont === OTHER_FONT ? (
                <FontNameField label={t('headingFontName')} value={headlineFontName} onChange={setHeadlineFontName} />
              ) : null}
              {design !== 'photo' ? (
                <>
                  <span className="text-label text-ink-secondary">{t('subheading')}</span>
                  <ChoiceList
                    label={t('subheadingFontStyle')}
                    items={fontItems}
                    value={subheadingFont}
                    onChange={setSubheadingFont}
                  />
                  {subheadingFont === OTHER_FONT ? (
                    <FontNameField label={t('subheadingFontName')} value={subheadingFontName} onChange={setSubheadingFontName} />
                  ) : null}
                </>
              ) : null}
            </SettingRow>
          </>
        )}
        <SettingRow
          icon={Frame}
          label={t('format')}
          value={tc(`formats.${format}.label`)}
          open={open === 'format'}
          onToggle={() => toggle('format')}
        >
          <ChoiceList label={t('format')} items={formatItems} value={format} onChange={setFormat} />
        </SettingRow>
        {defaults.hasLogo ? (
          <SettingSwitch
            icon={Stamp}
            label={t('logo')}
            value={showLogo ? t('logoShown') : t('logoHidden')}
            checked={showLogo}
            onChange={setShowLogo}
          />
        ) : (
          <p className="px-2 py-2 text-caption text-ink-secondary">
            {t.rich('logoAdd', {
              link: (chunks) => (
                <Link href="/brand#brand" className="text-accent underline underline-offset-2">
                  {chunks}
                </Link>
              ),
            })}
          </p>
        )}
      </SettingsGroup>

      <SettingsGroup label={t('groups.output')}>
        <SettingRow
          icon={Copy}
          label={carousel ? t('slideCount') : t('howMany')}
          value={carousel ? t('slidesValue', { count: Number(slides) }) : t('countValue', { count: Number(variants) })}
          open={open === 'count'}
          onToggle={() => toggle('count')}
        >
          <SegmentedControl
            label={carousel ? t('slideCount') : t('howMany')}
            options={carousel ? SLIDE_OPTIONS : VARIANT_OPTIONS}
            value={carousel ? slides : variants}
            onChange={carousel ? setSlides : setVariants}
          />
          <span className="text-caption text-ink-secondary">
            {carousel ? t('eachSlide') : t('eachOption')}
          </span>
        </SettingRow>
      </SettingsGroup>
    </SettingsPanel>
  );
}
