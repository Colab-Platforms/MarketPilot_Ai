import { randomBytes } from 'node:crypto';

const PREFIX = 'mp_';

// Cashfree order ids allow letters, digits, _ and -, up to 50 characters. This one carries the workspace
// so a webhook can open the right tenant before it reads anything (44 characters).
export function newOrderId(workspaceId: string): string {
  return `${PREFIX}${workspaceId.replaceAll('-', '')}_${randomBytes(4).toString('hex')}`;
}

export function workspaceOfOrder(orderId: string): string | null {
  const match = /^mp_([0-9a-f]{32})_[0-9a-f]{8}$/.exec(orderId);
  if (!match?.[1]) return null;
  const h = match[1];
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
