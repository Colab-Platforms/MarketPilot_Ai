import { DomainError } from '@/common';
import { PlanFormatRegistry, type PlanFormatHandler } from './plan-format.registry';

const imageHandler: PlanFormatHandler = {
  format: 'image',
  start: jest.fn(async () => null),
  complete: jest.fn(async () => null),
};

describe('PlanFormatRegistry', () => {
  const registry = new PlanFormatRegistry([imageHandler]);

  it('offers a format only when its handler is registered and it is switched on', () => {
    expect(registry.isAvailable('image')).toBe(true);
    expect(registry.isAvailable('reel')).toBe(false);
  });

  it('routes an item to the handler for its format', () => {
    expect(registry.handlerFor('image')).toBe(imageHandler);
  });

  it('rejects a format with no handler as a validation error', () => {
    expect(() => registry.handlerFor('reel')).toThrow(DomainError);
    expect(() => registry.assertAvailable('reel')).toThrow(expect.objectContaining({ status: 400 }) as unknown as Error);
  });
});
