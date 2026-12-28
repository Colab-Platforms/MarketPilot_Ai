import { randomUUID } from 'node:crypto';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import type { MediaStoragePort } from '@/infra/storage';
import type { BrandProfileService } from '@/modules/brand';
import { AssetsService, libraryFolder, type AssetActor } from './assets.service';

// Runs only against an isolated local test database (TEST_DATABASE_URL on localhost). Without it, the suite is skipped.
const testUrl = process.env.TEST_DATABASE_URL;
const describeDb = testUrl ? describe : describe.skip;

describeDb('AssetsService: Canva library methods (isolated database)', () => {
  let prisma: PrismaService;
  let storage: { isAvailable: jest.Mock; uploadImage: jest.Mock };
  let service: AssetsService;
  let workspaceId: string;
  let otherWorkspaceId: string;
  let ownerId: string;
  let brandId: string;
  let owner: AssetActor;
  let analyst: AssetActor;

  beforeAll(async () => {
    const url = new URL(testUrl ?? '');
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
      throw new Error('TEST_DATABASE_URL must point at a local test database');
    }
    process.env.DATABASE_URL = testUrl;
    prisma = new PrismaService();
    await prisma.$connect();
  });

  beforeEach(async () => {
    workspaceId = randomUUID();
    otherWorkspaceId = randomUUID();
    ownerId = randomUUID();
    brandId = randomUUID();
    await prisma.workspace.create({ data: { id: workspaceId, name: 'Assets test' } });
    await prisma.workspace.create({ data: { id: otherWorkspaceId, name: 'Other' } });
    await prisma.user.create({ data: { id: ownerId, email: `${ownerId}@example.invalid`, name: 'Owner' } });
    await prisma.membership.create({ data: { workspaceId, userId: ownerId, role: 'owner' } });
    await prisma.brand.create({ data: { id: brandId, workspaceId, name: 'Brand' } });
    owner = { workspaceId, userId: ownerId, role: 'owner' };
    analyst = { workspaceId, userId: ownerId, role: 'analyst' };

    storage = {
      isAvailable: jest.fn(() => true),
      uploadImage: jest.fn(async () => ({ url: `https://res.cloudinary.com/x/${randomUUID()}.png`, width: 640, height: 480 })),
    };
    service = new AssetsService(
      prisma,
      storage as unknown as MediaStoragePort,
      { brandIdOf: jest.fn() } as unknown as BrandProfileService,
    );
  });

  afterEach(async () => {
    await prisma.workspace.delete({ where: { id: workspaceId } });
    await prisma.workspace.delete({ where: { id: otherWorkspaceId } });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const exported = (bytes = Buffer.from('png-bytes')) => ({ brandId, createdByUserId: ownerId, bytes });

  it('stores the export in the workspace folder and records it as a Canva asset with the original brand', async () => {
    const asset = await service.saveCanvaExport(owner, exported());
    expect(storage.uploadImage).toHaveBeenCalledWith(expect.any(Buffer), 'image/png', libraryFolder(workspaceId));
    expect(asset).toMatchObject({ kind: 'image', source: 'canva', width: 640, height: 480, bytes: 'png-bytes'.length });
    const row = await prisma.asset.findUniqueOrThrow({ where: { id: asset.id } });
    expect(row).toMatchObject({ workspaceId, brandId, createdByUserId: ownerId, source: 'canva', mediaType: 'image/png' });
  });

  it('refuses a viewer-only role before uploading or writing anything', async () => {
    await expect(service.saveCanvaExport(analyst, exported())).rejects.toBeInstanceOf(DomainError);
    expect(storage.uploadImage).not.toHaveBeenCalled();
    expect(await prisma.asset.count({ where: { workspaceId, source: 'canva' } })).toBe(0);
  });

  it('refuses when media storage is not set up, with no row written', async () => {
    storage.isAvailable.mockReturnValue(false);
    await expect(service.saveCanvaExport(owner, exported())).rejects.toMatchObject({ status: 503 });
    expect(await prisma.asset.count({ where: { workspaceId, source: 'canva' } })).toBe(0);
  });

  it('returns a saved copy only inside its own workspace, and only while it is not deleted', async () => {
    const asset = await service.saveCanvaExport(owner, exported());
    expect(await service.libraryAssetOf(workspaceId, asset.id)).toMatchObject({ id: asset.id, source: 'canva' });
    expect(await service.libraryAssetOf(otherWorkspaceId, asset.id)).toBeNull();

    await service.removeAssetInWorkspace(workspaceId, asset.id);
    expect(await service.libraryAssetOf(workspaceId, asset.id)).toBeNull();
    const row = await prisma.asset.findUniqueOrThrow({ where: { id: asset.id } });
    expect(row.deletedAt).not.toBeNull();
  });

  it('removes a copy only from the workspace named, so another workspace cannot hide it', async () => {
    const asset = await service.saveCanvaExport(owner, exported());
    await service.removeAssetInWorkspace(otherWorkspaceId, asset.id);
    const row = await prisma.asset.findUniqueOrThrow({ where: { id: asset.id } });
    expect(row.deletedAt).toBeNull();
  });

  it('leaves the original picture unchanged when a copy is saved and then removed', async () => {
    const original = await prisma.asset.create({
      data: { workspaceId, brandId, kind: 'image', source: 'upload', url: `https://res.cloudinary.com/x/${randomUUID()}.jpg` },
    });
    const copy = await service.saveCanvaExport(owner, exported());
    await service.removeAssetInWorkspace(workspaceId, copy.id);
    const after = await prisma.asset.findUniqueOrThrow({ where: { id: original.id } });
    expect(after).toMatchObject({ source: 'upload', deletedAt: null, url: original.url });
  });

  it('returns the brand and folder of a library picture for an outside editor, only inside its workspace', async () => {
    const picture = await prisma.asset.create({
      data: { workspaceId, brandId, kind: 'image', source: 'upload', url: `https://res.cloudinary.com/x/${randomUUID()}.jpg`, bytes: 1234 },
    });
    await expect(service.libraryImageForEdit(owner, picture.id)).resolves.toEqual({
      kind: 'image',
      url: picture.url,
      mediaType: null,
      bytes: 1234,
      brandId,
      folder: libraryFolder(workspaceId),
    });
    await expect(service.libraryImageForEdit({ ...owner, workspaceId: otherWorkspaceId }, picture.id)).resolves.toBeNull();
  });
});
