import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK, type KeyLike } from 'jose';
import { ErrorCode } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { CanvaReturnService } from './canva-return.service';
import { correlationStateOf } from './canva-return-state';
import type { StoredCanvaSession } from './canva-edit-session.repository';

const CLIENT_ID = 'OC-test-client';
const WORKSPACE = '11111111-2222-4333-8444-555555555555';
const SESSION = '66666666-7777-4888-8999-aaaaaaaaaaaa';
const OWNER = '99999999-aaaa-4bbb-8ccc-dddddddddddd';
const DESIGN = 'DAGdesign1';

async function keyPair() {
  const { publicKey, privateKey } = await generateKeyPair('EdDSA', { crv: 'Ed25519', extractable: true });
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'EdDSA', use: 'sig' };
  return { privateKey: privateKey as KeyLike, keys: createLocalJWKSet({ keys: [jwk] }) };
}

function session(overrides: Partial<StoredCanvaSession> = {}): StoredCanvaSession {
  return {
    id: SESSION,
    workspaceId: WORKSPACE,
    userId: OWNER,
    sourceAssetId: 'aaaaaaaa-0000-4000-8000-000000000001',
    resultAssetId: null,
    canvaAssetId: 'asset-1',
    canvaDesignId: DESIGN,
    status: 'active',
    linkValidUntil: new Date(),
    idempotencyKey: 'key-1',
    lastOpenedAt: null,
    removedAt: null,
    createdAt: new Date(),
    saveLeaseToken: null,
    saveLeaseUntil: null,
    ...overrides,
  };
}

function token(privateKey: KeyLike, overrides: Record<string, unknown> = {}, expiresAt?: number): Promise<string> {
  const payload = {
    aud: CLIENT_ID,
    type: 'rti',
    sub: 'canva-user',
    team_id: 'team',
    design_id: DESIGN,
    correlation_state: correlationStateOf(WORKSPACE, SESSION),
    jti: 'jti-1',
    ...overrides,
  };
  const builder = new SignJWT(payload).setProtectedHeader({ alg: 'EdDSA', kid: 'k1' }).setIssuedAt();
  return (expiresAt ? builder.setExpirationTime(expiresAt) : builder.setExpirationTime('1h')).sign(privateKey);
}

function setup(overrides: { stored?: StoredCanvaSession | null; role?: string | null; save?: jest.Mock; keys: ReturnType<typeof createLocalJWKSet>; clientId?: string | undefined }) {
  const repository = {
    findSessionInWorkspace: jest.fn().mockResolvedValue(overrides.stored === undefined ? session() : overrides.stored),
    findMembershipRole: jest.fn().mockResolvedValue(overrides.role === undefined ? 'owner' : overrides.role),
  };
  const save = overrides.save ?? jest.fn().mockResolvedValue({ kind: 'saved', asset: { id: 'asset-saved' } });
  const saves = { save };
  const clientId = 'clientId' in overrides ? overrides.clientId : CLIENT_ID;
  const config = { get: jest.fn().mockReturnValue(clientId) };
  const service = new CanvaReturnService(repository as never, saves as never, config as never, overrides.keys);
  return { service, repository, save };
}

describe('CanvaReturnService', () => {
  it('saves the edited design once for a valid return and reports the session', async () => {
    const { privateKey, keys } = await keyPair();
    const { service, save } = setup({ keys });
    const outcome = await service.handle(await token(privateKey));
    expect(outcome).toEqual({ result: 'edited', sessionId: SESSION });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ workspaceId: WORKSPACE, userId: OWNER, role: 'owner' }, SESSION);
  });

  it('does not export again when the session already has its saved picture (repeated return)', async () => {
    const { privateKey, keys } = await keyPair();
    const { service, save } = setup({ keys, stored: session({ resultAssetId: 'asset-saved' }) });
    expect(await service.handle(await token(privateKey))).toEqual({ result: 'edited', sessionId: SESSION });
    expect(save).not.toHaveBeenCalled();
  });

  it('reports an expired token without exporting', async () => {
    const { privateKey, keys } = await keyPair();
    const { service, save } = setup({ keys });
    const past = Math.floor(Date.now() / 1000) - 3600;
    expect(await service.handle(await token(privateKey, {}, past))).toEqual({ result: 'edit-expired' });
    expect(save).not.toHaveBeenCalled();
  });

  it('refuses a token signed by another key', async () => {
    const trusted = await keyPair();
    const attacker = await keyPair();
    const { service, save } = setup({ keys: trusted.keys });
    expect(await service.handle(await token(attacker.privateKey))).toEqual({ result: 'edit-failed' });
    expect(save).not.toHaveBeenCalled();
  });

  it('refuses when the design in the token is not the session design', async () => {
    const { privateKey, keys } = await keyPair();
    const { service, save } = setup({ keys });
    expect(await service.handle(await token(privateKey, { design_id: 'DAGother' }))).toEqual({ result: 'edit-failed' });
    expect(save).not.toHaveBeenCalled();
  });

  it('refuses a correlation state that does not match the session it names', async () => {
    const { privateKey, keys } = await keyPair();
    const { service, save } = setup({ keys });
    const forged = correlationStateOf(WORKSPACE, '11111111-1111-4111-8111-111111111111');
    expect(await service.handle(await token(privateKey, { correlation_state: forged }))).toEqual({ result: 'edit-failed' });
    expect(save).not.toHaveBeenCalled();
  });

  it('refuses a session that was removed or is unavailable', async () => {
    const { privateKey, keys } = await keyPair();
    for (const status of ['removed', 'unavailable'] as const) {
      const { service, save } = setup({ keys, stored: session({ status }) });
      expect(await service.handle(await token(privateKey))).toEqual({ result: 'edit-failed' });
      expect(save).not.toHaveBeenCalled();
    }
  });

  it('refuses when the session does not exist in the named workspace', async () => {
    const { privateKey, keys } = await keyPair();
    const { service, save } = setup({ keys, stored: null });
    expect(await service.handle(await token(privateKey))).toEqual({ result: 'edit-failed' });
    expect(save).not.toHaveBeenCalled();
  });

  it('refuses when the session owner is no longer a member of the workspace', async () => {
    const { privateKey, keys } = await keyPair();
    const { service, save } = setup({ keys, role: null });
    expect(await service.handle(await token(privateKey))).toEqual({ result: 'edit-failed' });
    expect(save).not.toHaveBeenCalled();
  });

  it('reports a failed export without saving a partial result', async () => {
    const { privateKey, keys } = await keyPair();
    const save = jest.fn().mockRejectedValue(new DomainError(ErrorCode.Internal, 'export failed', 502));
    const { service } = setup({ keys, save });
    expect(await service.handle(await token(privateKey))).toEqual({ result: 'edit-failed' });
  });

  it('refuses a missing token and a missing Client ID', async () => {
    const { privateKey, keys } = await keyPair();
    expect(await setup({ keys }).service.handle(undefined)).toEqual({ result: 'edit-failed' });
    const unconfigured = setup({ keys, clientId: undefined });
    expect(await unconfigured.service.handle(await token(privateKey))).toEqual({ result: 'edit-failed' });
    expect(unconfigured.save).not.toHaveBeenCalled();
  });
});
