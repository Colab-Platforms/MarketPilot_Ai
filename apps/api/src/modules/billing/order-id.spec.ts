import { newOrderId, workspaceOfOrder } from './order-id';

describe('order ids', () => {
  const workspace = '0193f2a4-7c1e-7b2a-8d4e-5f6a7b8c9d0e';

  it('round-trips the workspace and fits Cashfree\'s 50 character limit', () => {
    const id = newOrderId(workspace);
    expect(id.length).toBeLessThanOrEqual(50);
    expect(workspaceOfOrder(id)).toBe(workspace);
  });

  it('ignores orders that are not ours', () => {
    expect(workspaceOfOrder('order_123')).toBeNull();
    expect(workspaceOfOrder('mp_zz_12345678')).toBeNull();
  });
});
