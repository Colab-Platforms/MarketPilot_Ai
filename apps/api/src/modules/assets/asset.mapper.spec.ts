import { toAsset, type AssetWithFeedback } from './asset.mapper';

const base = {
  id: '22222222-2222-4222-8222-222222222222',
  workspaceId: '44444444-4444-4444-8444-444444444444',
  brandId: '55555555-5555-4555-8555-555555555555',
  createdByUserId: null,
  source: 'generated',
  url: 'https://cdn.example.com/a.png',
  name: null,
  width: 1024,
  height: 1024,
  bytes: 100,
  durationSeconds: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  styleReferenceAt: null,
  feedback: [],
} as unknown as AssetWithFeedback;

describe('toAsset editable', () => {
  it('is editable for a generated image with a studio output', () => {
    expect(toAsset({ ...base, kind: 'image', studioOutputId: '33333333-3333-4333-8333-333333333333' } as AssetWithFeedback).editable).toBe(true);
  });

  it('is not editable for an uploaded image', () => {
    expect(toAsset({ ...base, kind: 'image', studioOutputId: null } as AssetWithFeedback).editable).toBe(false);
  });

  it('is not editable for a video', () => {
    expect(toAsset({ ...base, kind: 'video', studioOutputId: '33333333-3333-4333-8333-333333333333' } as AssetWithFeedback).editable).toBe(false);
  });
});
