import { formatCopilotRouteLog } from './routing-log';

const RUN = '01a27dbe-fc2f-7532-9b11-23f1d6021b73';

describe('formatCopilotRouteLog', () => {
  it('prints the route, reason, cue, screened domains, offered tools and escalation', () => {
    const text = formatCopilotRouteLog(RUN, {
      route: 'reasoning',
      routeDecision: { route: 'reasoning', reason: 'policy_or_medical', cue: 'delivery' },
      screen: { blocked: false, domains: ['brain'] },
      tools: ['brain.search', 'profile.get'],
      escalation: null,
    });
    expect(text.split('\n')).toEqual([
      '[COPILOT_ROUTE]',
      `Run ID: ${RUN}`,
      'Route: reasoning',
      'Initial route: reasoning',
      'Reason: policy_or_medical',
      'Cue: delivery',
      'Screened domains: brain',
      'Tools offered: brain.search,profile.get',
      'Escalation: none',
    ]);
  });

  it('reports a screen-blocked turn as blocked, with no domains, tools or cue', () => {
    const text = formatCopilotRouteLog(RUN, {
      route: 'reasoning',
      routeDecision: null,
      screen: { blocked: true, domains: [] },
      tools: [],
      escalation: null,
    });
    expect(text).toContain('Reason: screen_blocked');
    expect(text).toContain('Cue: -');
    expect(text).toContain('Screened domains: none');
    expect(text).toContain('Tools offered: none');
  });

  it('records the escalation that moved a fast turn to Sonnet', () => {
    const text = formatCopilotRouteLog(RUN, {
      route: 'reasoning',
      routeDecision: { route: 'fast', reason: 'approved_read_domain', cue: null },
      screen: { blocked: false, domains: ['brain'] },
      tools: ['brain.search'],
      escalation: 'pre_text_error:rate_limited',
    });
    expect(text).toContain('Route: reasoning');
    expect(text).toContain('Initial route: fast');
    expect(text).toContain('Escalation: pre_text_error:rate_limited');
  });

  it('never prints owner text or answer text', () => {
    const text = formatCopilotRouteLog(RUN, {
      route: 'fast',
      routeDecision: { route: 'fast', reason: 'approved_read_domain', cue: null },
      screen: { blocked: false, domains: ['brain'] },
      tools: ['brain.search'],
      escalation: null,
    });
    expect(text).not.toMatch(/owner|message|content|answer/i);
  });
});
