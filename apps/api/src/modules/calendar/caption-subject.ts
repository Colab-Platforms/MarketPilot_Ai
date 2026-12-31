import { ErrorCode, type PostFormat } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { TenantTx } from '@/infra/prisma';
import { formatFor } from './post-rules';

// What this one post shows, so its caption is about it and not about the business in general.
export interface CaptionSubject {
  format: PostFormat;
  media: string[];
  // Pictures the model looks at; a video is represented by its first frame.
  imageUrls: string[];
  productIds: string[];
}

const MAX_PICTURES = 3;
const MAX_TEXT_CHARS = 400;

interface Concept {
  recipeId?: unknown;
  scene?: unknown;
  headline?: unknown;
  // Set for carousel slides, which are told apart by their picture.
  url?: unknown;
  body?: unknown;
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, MAX_TEXT_CHARS) : null);

// Cloudinary resizes and converts on delivery; a video on another host has no frame to show.
export function previewUrl(url: string, kind: 'image' | 'video'): string | null {
  if (!url.startsWith('https://')) return null;
  const upload = `/${kind}/upload/`;
  if (!url.startsWith('https://res.cloudinary.com/') || !url.includes(upload)) return kind === 'image' ? url : null;
  if (kind === 'image') return url.replace(upload, `${upload}f_jpg,w_1024,c_limit/`);
  return url.replace(upload, `${upload}so_0,f_jpg,w_1024,c_limit/`).replace(/\.\w+(?=$|\?)/, '.jpg');
}

export async function captionSubject(tx: TenantTx, brandId: string, assetIds: string[]): Promise<CaptionSubject> {
  const found = await tx.asset.findMany({
    where: { id: { in: assetIds }, brandId, deletedAt: null },
    select: { id: true, kind: true, url: true, name: true, studioOutputId: true, reelRenderId: true },
  });
  if (found.length !== new Set(assetIds).size) {
    throw new DomainError(ErrorCode.Validation, 'A file in this post is not in your library', 400);
  }
  // The order of the post, so the cover is described first.
  const assets = assetIds.flatMap((id) => found.find((asset) => asset.id === id) ?? []);
  const outputs = await tx.studioOutput.findMany({
    where: { id: { in: assets.flatMap((a) => a.studioOutputId ?? []) } },
    select: { id: true, recipeId: true, generation: { select: { productId: true, productName: true, input: true, concepts: true } } },
  });
  const renders = await tx.reelRender.findMany({
    where: { id: { in: assets.flatMap((a) => a.reelRenderId ?? []) } },
    select: { id: true, project: { select: { productId: true, productName: true } } },
  });

  const productIds = new Set<string>();
  const media = assets.map((asset) => {
    const output = outputs.find((o) => o.id === asset.studioOutputId);
    const made = output?.generation ?? renders.find((r) => r.id === asset.reelRenderId)?.project;
    if (made?.productId) productIds.add(made.productId);
    const input = output?.generation.input as { brief?: unknown; headline?: unknown } | undefined;
    const concepts = output?.generation.concepts as Concept[] | undefined;
    const slide = concepts?.find((c) => c.url === asset.url);
    const concept = slide ?? concepts?.find((c) => c.recipeId === output?.recipeId);
    const brief = text(input?.brief);
    const scene = text(concept?.scene);
    // The owner's headline is the cover's alone; every other slide has its own.
    const headline = slide ? text(slide.headline) : (text(input?.headline) ?? text(concept?.headline));
    const body = text(slide?.body);
    return [
      asset.kind === 'video' ? 'A video' : 'A picture',
      asset.name ? `file name: ${asset.name}` : null,
      made?.productName ? `product: ${made.productName}` : null,
      brief ? `asked for: ${brief}` : null,
      scene ? `scene: ${scene}` : null,
      headline ? `text on it: ${headline}` : null,
      body ? `smaller text: ${body}` : null,
    ]
      .filter(Boolean)
      .join('; ');
  });

  return {
    format: formatFor(assets.map((a) => a.kind)),
    media,
    imageUrls: assets.flatMap((a) => previewUrl(a.url, a.kind) ?? []).slice(0, MAX_PICTURES),
    productIds: [...productIds],
  };
}
