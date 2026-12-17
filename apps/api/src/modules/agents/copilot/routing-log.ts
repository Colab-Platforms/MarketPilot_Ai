import type { CopilotStateValue } from './graph/state';

type RoutingState = Pick<CopilotStateValue, 'route' | 'routeDecision' | 'screen' | 'tools' | 'escalation'>;

// One block per copilot run: which route answered it, why, and what it was offered. Carries category
// names and tool names only, never the owner's text.
export function formatCopilotRouteLog(runId: string, state: RoutingState): string {
  const reason = state.screen.blocked ? 'screen_blocked' : (state.routeDecision?.reason ?? 'unknown');
  const cue = state.routeDecision?.cue ?? '-';
  const domains = state.screen.domains.length > 0 ? state.screen.domains.join(',') : 'none';
  const tools = state.tools.length > 0 ? state.tools.join(',') : 'none';
  return [
    '[COPILOT_ROUTE]',
    `Run ID: ${runId}`,
    `Route: ${state.route}`,
    `Initial route: ${state.routeDecision?.route ?? '-'}`,
    `Reason: ${reason}`,
    `Cue: ${cue}`,
    `Screened domains: ${domains}`,
    `Tools offered: ${tools}`,
    `Escalation: ${state.escalation ?? 'none'}`,
  ].join('\n');
}
