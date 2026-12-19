import type { OnboardingSession } from '@prisma/client';
import { toState } from './onboarding.service';

// A new owner's first visit: the session is in progress at the first step.
const brand = { id: 'b1', name: 'Urban monkey', known: [] } as never;

const session = (overrides: Record<string, unknown>) =>
  ({ id: 's1', track: 'business', status: 'in_progress', currentStep: 'type', answers: {}, completedSteps: [], ...overrides }) as unknown as OnboardingSession;

describe('onboarding state: where a signed-in user goes next', () => {
  it('a new user, still in progress, is sent to the step they are on', () => {
    const state = toState(session({ status: 'in_progress', currentStep: 'type' }), brand);
    expect(state.status).toBe('in_progress');
    expect(state.currentStep).toBe('type');
  });

  it('a user who has completed onboarding has no step left, so they go on to the home page', () => {
    const state = toState(session({ status: 'completed', currentStep: 'review' }), brand);
    expect(state.status).toBe('completed');
    expect(state.currentStep).toBeNull();
  });
});
