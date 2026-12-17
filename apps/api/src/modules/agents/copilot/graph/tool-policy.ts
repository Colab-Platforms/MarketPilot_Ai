import type { AnyTool, ToolDomain } from '@/common';

// Domains whose read-only tools a Haiku turn may see. Every other domain stays on Sonnet, with the
// full tool set, so a fast turn can never reach a publishing, calendar, billing or image tool.
export const FAST_READ_DOMAINS: readonly ToolDomain[] = ['brain', 'profile'];

// The only tools a fast-route turn is offered: read-only and in an approved domain. Generate and
// propose tools are excluded by kind, and tools.search (domain `meta`) by domain, so a fast turn
// cannot widen its own tool set mid-run.
export function fastRouteToolNames(allowed: readonly AnyTool[], domains: readonly ToolDomain[]): string[] {
  const approved = new Set<ToolDomain>(domains.filter((domain) => FAST_READ_DOMAINS.includes(domain)));
  return allowed
    .filter((tool) => tool.kind === 'read' && approved.has(tool.domain))
    .map((tool) => tool.name);
}
