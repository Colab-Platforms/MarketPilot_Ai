import { strategyIntakeSchema, type ProfileResponse, type StrategyIntake } from '@marketpilot/contracts';

// The form and the profile hold the same facts, so nothing is asked twice: these are read from the
// profile to fill the form and written back when the owner confirms them.
const TEXT_KEYS = {
  primaryObjective: 'primaryObjective',
  audienceSummary: 'audienceSummary',
  customerReach: 'customerReach',
  toneOfVoice: 'toneOfVoice',
  instagramUrl: 'social.instagram',
  facebookUrl: 'social.facebook',
} as const;

const LIST_KEYS = {
  secondaryObjectives: 'secondaryObjectives',
  preferredChannels: 'preferredChannels',
  topicsToAvoid: 'topicsToAvoid',
} as const;

// Profile values first, then anything only an earlier strategy form asked.
export function prefillIntake(profile: ProfileResponse, earlier: unknown): Partial<StrategyIntake> {
  const values = new Map(profile.sections.flatMap((s) => s.fields).map((f) => [f.key, f.value]));
  const found: Record<string, unknown> = {};
  for (const [name, key] of Object.entries(TEXT_KEYS)) {
    const value = values.get(key);
    if (typeof value === 'string' && value.trim()) found[name] = value.trim();
  }
  for (const [name, key] of Object.entries(LIST_KEYS)) {
    const value = values.get(key);
    if (Array.isArray(value) && value.length > 0) found[name] = value.filter((v) => typeof v === 'string');
  }
  const previous = strategyIntakeSchema.safeParse(earlier);
  if (previous.success) {
    const { instagramFollowers, facebookFollowers, postingFrequency, whatWorked, canProvide, reviews, postsPerWeek, postingDays } = previous.data;
    Object.assign(found, { instagramFollowers, facebookFollowers, postingFrequency, whatWorked, canProvide, reviews, postsPerWeek, postingDays });
  }
  // A stored value that no longer fits the form is asked again rather than failing the page.
  const shape = strategyIntakeSchema.shape;
  return Object.fromEntries(
    Object.entries(found).filter(([name, value]) => shape[name as keyof typeof shape].safeParse(value).success),
  ) as Partial<StrategyIntake>;
}

// What goes back to the profile. Empty answers are left out, so a blank box never erases a saved value.
export function profileValuesOf(intake: StrategyIntake): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [name, key] of Object.entries(TEXT_KEYS)) {
    const value = intake[name as keyof typeof TEXT_KEYS];
    if (value) values[key] = value;
  }
  for (const [name, key] of Object.entries(LIST_KEYS)) {
    const value = intake[name as keyof typeof LIST_KEYS];
    if (value.length > 0) values[key] = value;
  }
  return values;
}
