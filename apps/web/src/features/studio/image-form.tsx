'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
  type ProductItem,
} from '@marketpilot/contracts';
import { Alert, Button, Field, Input, SegmentedControl, Textarea } from '@marketpilot/ui';
import {
  ChoiceList,
  SettingRow,
  SettingSwitch,
  SettingsGroup,
  SettingsPanel,
} from './settings-panel';
import { IdeaSeedNote, type IdeaSeed } from './idea-seed';

const NO_PRODUCT = '';
const VARIANT_OPTIONS = Array.from({ length: MAX_IMAGE_VARIANTS }, (_, i) => ({
  value: String(i + 1),
  label: String(i + 1),
}));
const DESIGN_ITEMS = IMAGE_DESIGNS.map((d) => ({ value: d.value, label: d.label, hint: d.hint }));
const FORMAT_ITEMS = IMAGE_FORMATS.map((f) => ({ value: f.value, label: f.label, hint: f.use }));

const AUTO_FONT = 'auto';
const OTHER_FONT = 'other';
type FontChoice = ImageFontStyle | typeof AUTO_FONT | typeof OTHER_FONT;
const FONT_ITEMS: { value: FontChoice; label: string; hint: string }[] = [
  { value: AUTO_FONT, label: 'Auto', hint: 'We match it to the idea' },
  ...IMAGE_FONT_STYLES.map((f) => ({ value: f.value, label: f.label, hint: f.hint })),
  { value: OTHER_FONT, label: 'Other', hint: 'Type a font name' },
];
const fontLabel = (value: FontChoice, name: string) =>
  (value === OTHER_FONT && name.trim()) || (FONT_ITEMS.find((f) => f.value === value)?.label ?? value);
const listedFont = (value: FontChoice): ImageFontStyle | null =>
  value === AUTO_FONT || value === OTHER_FONT ? null : value;
const namedFont = (value: FontChoice, name: string): string | null =>
  value === OTHER_FONT ? name.trim() || null : null;

function FontNameField({ label, value, onChange }: { label: string; value: string; onChange: (name: string) => void }) {
  return (
    <Field label={label} helper="For example: ABC Diatype, Manrope. The image copies its look; it may not be exact.">
      <Input value={value} maxLength={FONT_NAME_MAX_CHARS} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

type RowId = 'product' | 'words' | 'font' | 'brief' | 'design' | 'format' | 'count';

interface ImageFormProps {
  products: ProductItem[];
  defaults: ImageGenerationList['defaults'];
  submitting: boolean;
  error: string | null;
  fieldErrors: Record<string, string>;
  onSubmit: (body: CreateImageGenerationInput) => void;
  // A daily idea the owner chose; its settings replace the current ones.
  seed?: IdeaSeed<PostPrefill> | null;
  onClearSeed?: () => void;
}

export function ImageForm({
  products,
  defaults,
  submitting,
  error,
  fieldErrors,
  onSubmit,
  seed = null,
  onClearSeed,
}: ImageFormProps) {
  const [open, setOpen] = useState<RowId | null>('brief');
  const [brief, setBrief] = useState('');
  const [format, setFormat] = useState<ImageFormat>('square');
  const [design, setDesign] = useState<ImageDesign>(defaults.design);
  const [productId, setProductId] = useState(NO_PRODUCT);
  const [headline, setHeadline] = useState('');
  const [subheading, setSubheading] = useState('');
  const [buttonText, setButtonText] = useState('');
  const [showLogo, setShowLogo] = useState(defaults.design !== 'photo');
  const [variants, setVariants] = useState('2');
  const [headlineFont, setHeadlineFont] = useState<FontChoice>(AUTO_FONT);
  const [subheadingFont, setSubheadingFont] = useState<FontChoice>(AUTO_FONT);
  const [headlineFontName, setHeadlineFontName] = useState('');
  const [subheadingFontName, setSubheadingFontName] = useState('');
  const [briefTouched, setBriefTouched] = useState(false);

  const briefLength = brief.trim().length;
  const briefProblem =
    briefLength < BRIEF_MIN_CHARS
      ? `Describe the image in at least ${BRIEF_MIN_CHARS} characters`
      : undefined;
  const briefError = (briefTouched ? briefProblem : undefined) ?? fieldErrors.brief;
  const product = products.find((p) => p.id === productId);
  const toggle = (id: RowId) => setOpen((current) => (current === id ? null : id));
  const wordsError = fieldErrors.headline ?? fieldErrors.subheading ?? fieldErrors.buttonText;

  // Using an idea replaces the settings with its own; the owner can still change any of them.
  // Only a new seed applies, so a refetch of the product list never overwrites their edits.
  const productIds = products.map((p) => p.id).join(',');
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
    setProductId(
      idea.productId && productIds.split(',').includes(idea.productId)
        ? idea.productId
        : NO_PRODUCT,
    );
    setBriefTouched(false);
    setOpen('brief');
  }, [seed?.id]);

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
      design,
      productId: productId || null,
      headline: headline.trim() || null,
      subheading: design !== 'photo' ? subheading.trim() || null : null,
      buttonText: design === 'designed' ? buttonText.trim() || null : null,
      showLogo: defaults.hasLogo && showLogo,
      variants: Number(variants),
      headlineFont: listedFont(headlineFont),
      subheadingFont: design === 'photo' ? null : listedFont(subheadingFont),
      headlineFontName: namedFont(headlineFont, headlineFontName),
      subheadingFontName: design === 'photo' ? null : namedFont(subheadingFont, subheadingFontName),
    });
  }

  return (
    <SettingsPanel
      title="Image settings"
      description="Describe the image. Everything else is optional and follows your brand profile."
      onReset={reset}
      onSubmit={submit}
      note={`Makes ${variants} ${variants === '1' ? 'option' : 'options'} to choose from. Usually under a minute.`}
      action={
        <>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Button type="submit" size="lg" loading={submitting} className="w-full">
            <Sparkles className="size-5" strokeWidth={2} aria-hidden="true" />
            Generate {variants === '1' ? 'image' : 'images'}
          </Button>
        </>
      }
    >
      {seed ? <IdeaSeedNote title={seed.title} onClear={onClearSeed} /> : null}
      <SettingsGroup label="Content">
        <SettingRow
          icon={MessageSquareText}
          label="What it shows"
          value={brief.trim() || 'Required. A sentence is enough.'}
          placeholder={!brief.trim()}
          error={briefError}
          open={open === 'brief'}
          onToggle={() => toggle('brief')}
        >
          <Field
            label="What should the image show?"
            hideLabel
            helper={`For example: our kaju katli on a festive table with diyas, for a Diwali offer. ${briefLength}/${BRIEF_MAX_CHARS}`}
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

        {products.length > 0 ? (
          <SettingRow
            icon={Package}
            label="Product"
            value={product ? product.name : 'No product, we choose'}
            placeholder={!product}
            error={fieldErrors.productId}
            open={open === 'product'}
            onToggle={() => toggle('product')}
            floating
          >
            <ChoiceList
              label="Product"
              value={productId}
              onChange={(id) => {
                setProductId(id);
                setOpen(null);
              }}
              items={[
                { value: NO_PRODUCT, label: 'No specific product' },
                ...products.map((p) => ({
                  value: p.id,
                  label: p.name,
                  hint:
                    p.imageUrls.length > 0 || p.imageUrl
                      ? 'We use its photos'
                      : 'No photos yet, inspired by its name',
                })),
              ]}
            />
          </SettingRow>
        ) : null}

        <SettingRow
          icon={Type}
          label="Words on the image"
          value={
            headline.trim()
              ? `“${headline.trim()}”`
              : design === 'photo'
                ? 'No text'
                : 'We write a headline'
          }
          placeholder={!headline.trim()}
          error={wordsError}
          open={open === 'words'}
          onToggle={() => toggle('words')}
        >
          <Field label="Headline" optional error={fieldErrors.headline}>
            <Input
              value={headline}
              maxLength={HEADLINE_MAX_CHARS}
              onChange={(e) => setHeadline(e.target.value)}
            />
          </Field>
          {design !== 'photo' ? (
            <Field
              label="Subheading"
              optional
              helper="A shorter line under the headline."
              error={fieldErrors.subheading}
            >
              <Input
                value={subheading}
                maxLength={SUBHEADING_MAX_CHARS}
                onChange={(e) => setSubheading(e.target.value)}
              />
            </Field>
          ) : null}
          {design === 'designed' ? (
            <Field
              label="Button text"
              optional
              helper="For example: Shop now, Order today."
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
            Printed exactly as you type, in any language.{' '}
            {design === 'photo'
              ? 'Leave the headline empty for an image without text.'
              : 'Leave the headline empty and we write one.'}
          </span>
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup label="Look">
        <SettingRow
          icon={ImageIcon}
          label="Style"
          value={IMAGE_DESIGNS.find((d) => d.value === design)?.label ?? design}
          open={open === 'design'}
          onToggle={() => toggle('design')}
        >
          <ChoiceList label="Style" items={DESIGN_ITEMS} value={design} onChange={chooseDesign} />
        </SettingRow>
        <SettingRow
          icon={CaseSensitive}
          label="Font style"
          value={
            design === 'photo'
              ? fontLabel(headlineFont, headlineFontName)
              : `Heading: ${fontLabel(headlineFont, headlineFontName)} · Subheading: ${fontLabel(subheadingFont, subheadingFontName)}`
          }
          open={open === 'font'}
          onToggle={() => toggle('font')}
        >
          <span className="text-label text-ink-secondary">Heading</span>
          <ChoiceList
            label="Heading font style"
            items={FONT_ITEMS}
            value={headlineFont}
            onChange={setHeadlineFont}
          />
          {headlineFont === OTHER_FONT ? (
            <FontNameField label="Heading font name" value={headlineFontName} onChange={setHeadlineFontName} />
          ) : null}
          {design !== 'photo' ? (
            <>
              <span className="text-label text-ink-secondary">Subheading</span>
              <ChoiceList
                label="Subheading font style"
                items={FONT_ITEMS}
                value={subheadingFont}
                onChange={setSubheadingFont}
              />
              {subheadingFont === OTHER_FONT ? (
                <FontNameField label="Subheading font name" value={subheadingFontName} onChange={setSubheadingFontName} />
              ) : null}
            </>
          ) : null}
        </SettingRow>
        <SettingRow
          icon={Frame}
          label="Format"
          value={IMAGE_FORMATS.find((f) => f.value === format)?.label ?? format}
          open={open === 'format'}
          onToggle={() => toggle('format')}
        >
          <ChoiceList label="Format" items={FORMAT_ITEMS} value={format} onChange={setFormat} />
        </SettingRow>
        {defaults.hasLogo ? (
          <SettingSwitch
            icon={Stamp}
            label="Your logo"
            value={showLogo ? 'Shown on the image' : 'Hidden'}
            checked={showLogo}
            onChange={setShowLogo}
          />
        ) : (
          <p className="px-2 py-2 text-caption text-ink-secondary">
            To put your logo on images,{' '}
            <Link href="/brand#brand" className="text-accent underline underline-offset-2">
              add it to your brand profile
            </Link>
            .
          </p>
        )}
      </SettingsGroup>

      <SettingsGroup label="Output">
        <SettingRow
          icon={Copy}
          label="How many options"
          value={`${variants} ${variants === '1' ? 'image' : 'images'}`}
          open={open === 'count'}
          onToggle={() => toggle('count')}
        >
          <SegmentedControl
            label="How many options"
            options={VARIANT_OPTIONS}
            value={variants}
            onChange={setVariants}
          />
          <span className="text-caption text-ink-secondary">
            Each option is a separate image to choose from.
          </span>
        </SettingRow>
      </SettingsGroup>
    </SettingsPanel>
  );
}
