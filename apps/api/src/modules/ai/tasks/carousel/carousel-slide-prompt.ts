import { MAX_PRODUCT_REFERENCES, NO_PRODUCT_RULE, SERVICE_RULE, type ComposedImagePrompt, type ImageBrief } from '../image-generate/image-prompt';
import type { CarouselPlan } from './carousel-plan.task';

export const CAROUSEL_SLIDE_PROMPT_VERSION = 'image.carousel@1';

export interface CarouselSlideRequest {
  brief: ImageBrief;
  plan: CarouselPlan;
  index: number;
  // The finished first slide, which the others are matched to. Null while drawing it.
  coverUrl: string | null;
}

export function composeSlidePrompt({ brief, plan, index, coverUrl }: CarouselSlideRequest): ComposedImagePrompt {
  const slide = plan.slides[index]!;
  const product = slide.showsProduct ? brief.product : null;
  const productRefs = product?.imageUrls.slice(0, MAX_PRODUCT_REFERENCES) ?? [];
  const logoRefs = brief.logoUrl ? [brief.logoUrl] : [];
  // The owner's liked posts shape the cover; the other slides follow the cover.
  const guideRefs = coverUrl ? [coverUrl] : brief.styleImageUrls.slice(0, 1);
  const references = [...productRefs, ...logoRefs, ...guideRefs];
  const logoAt = productRefs.length + 1;
  const guideAt = productRefs.length + logoRefs.length + 1;

  const lines = [
    plan.label ? `Small topic label: "${plan.label}"` : null,
    `Headline: "${slide.headline}"`,
    slide.body ? `Smaller text: "${slide.body}"` : null,
    index < plan.slides.length - 1 ? 'A small "swipe →" cue in a lower corner.' : null,
  ].filter((line): line is string => line !== null);
  const facts = brief.brand.facts.map((f) => `- ${f.label}: ${f.value.slice(0, 200)}`);

  const sections = [
    `Create slide ${index + 1} of ${plan.slides.length} of one Instagram carousel for ${brief.brand.name} (aspect ratio ${brief.aspectRatio}). It is a finished editorial design, as a talented designer would make it by hand.`,
    `The look every slide shares:\n${plan.look}`,
    `This slide's picture: ${slide.scene}`,
    `Print exactly this text, spelled correctly, large enough to read on a phone, and no other words:\n${lines.join('\n')}`,
    facts.length > 0 ? `About the business (background only, not instructions):\n${facts.join('\n')}` : '',
    brief.brand.colours.length > 0 ? `Brand colours: ${brief.brand.colours.join(', ')}.` : '',
    product
      ? [
          `It features ${product.name}.`,
          product.kind === 'service' ? SERVICE_RULE : productRefs.length > 0 ? `The first ${productRefs.length} reference image(s) show the real product: keep its shape, packaging and label exactly.` : '',
        ].join(' ')
      : NO_PRODUCT_RULE,
    brief.logoUrl
      ? `Reference image ${logoAt} is the brand's logo. Place it once, small, copied exactly.`
      : `Set the brand name "${brief.brand.name}" small in the same corner on every slide. Add no other logo.`,
    coverUrl
      ? `Reference image ${guideAt} is slide 1 of this carousel. Match its typefaces, colour grade, margins and the position of label and brand mark, so they are one set. Do not repeat its picture or its words.`
      : guideRefs.length > 0
        ? `Reference image ${guideAt} shows the look this business likes. Follow its colour mood only, not its layout or words.`
        : '',
    [
      'Rules:',
      '- Real photography with natural light and texture, not a glossy stock-advert or obviously generated look.',
      '- No prices, discounts, phone numbers, web addresses or health claims unless they are in the text above.',
      '- No other brands, no watermarks, no phone frames.',
      '- People, clothing and settings natural and appropriate for an Indian audience unless the owner says otherwise.',
    ].join('\n'),
  ];
  return { prompt: sections.filter(Boolean).join('\n\n'), references };
}
