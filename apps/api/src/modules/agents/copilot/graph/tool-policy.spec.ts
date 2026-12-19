import type { AnyTool, ToolDomain, ToolKind } from '@/common';
import { fastRouteToolNames } from './tool-policy';

const tool = (name: string, domain: ToolDomain, kind: ToolKind): AnyTool =>
  ({ name, domain, kind, roles: [], description: '', label: '' }) as unknown as AnyTool;

const catalogue: AnyTool[] = [
  tool('brain.search', 'brain', 'read'),
  tool('profile.get', 'profile', 'read'),
  tool('tools.search', 'meta', 'read'),
  tool('image.generate', 'content', 'generate'),
  tool('image.edit', 'content', 'generate'),
  tool('profile.propose_update', 'profile', 'propose'),
  tool('publish.schedule_post', 'publishing', 'propose'),
  tool('calendar.reschedule', 'calendar', 'propose'),
  tool('billing.top_up', 'billing', 'propose'),
];

const DOMAINS: ToolDomain[] = ['brain', 'profile', 'content', 'calendar', 'publishing', 'analytics', 'billing', 'meta'];

describe('fastRouteToolNames', () => {
  it('offers only the read-only tool in an approved domain for a brain question', () => {
    expect(fastRouteToolNames(catalogue, ['brain'])).toEqual(['brain.search']);
  });

  it('offers the read-only profile tool and never the profile proposal', () => {
    expect(fastRouteToolNames(catalogue, ['profile'])).toEqual(['profile.get']);
  });

  it('offers nothing for an image request, whatever the image tools in the catalogue', () => {
    expect(fastRouteToolNames(catalogue, ['content'])).toEqual([]);
  });

  it('offers nothing for publishing, calendar, billing or analytics domains', () => {
    for (const domain of ['publishing', 'calendar', 'billing', 'analytics'] as const) {
      expect(fastRouteToolNames(catalogue, [domain])).toEqual([]);
    }
  });

  it('offers nothing when the screen detected no domain', () => {
    expect(fastRouteToolNames(catalogue, [])).toEqual([]);
  });

  it('keeps only the approved read domain in a mixed domain set, and never content tools with it', () => {
    expect(fastRouteToolNames(catalogue, ['brain', 'content'])).toEqual(['brain.search']);
    expect(fastRouteToolNames(catalogue, ['brain', 'profile'])).toEqual(['brain.search', 'profile.get']);
  });

  it('never offers tools.search, even when the domains would otherwise match', () => {
    expect(fastRouteToolNames(catalogue, DOMAINS)).not.toContain('tools.search');
  });

  it('never offers a generate or propose tool for any combination of domains', () => {
    for (const domain of DOMAINS) {
      const names = fastRouteToolNames(catalogue, [domain]);
      for (const name of names) {
        const found = catalogue.find((t) => t.name === name);
        expect(found?.kind).toBe('read');
      }
    }
    expect(fastRouteToolNames(catalogue, DOMAINS).every((name) => ['brain.search', 'profile.get'].includes(name))).toBe(true);
  });

  it('only offers tools that the caller has already role-filtered', () => {
    const roleFiltered = catalogue.filter((t) => t.name !== 'brain.search');
    expect(fastRouteToolNames(roleFiltered, ['brain'])).toEqual([]);
  });
});
