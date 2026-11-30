import { z } from 'zod';

// A preference the Business Brain learned from the owner's feedback (ADR 0014). It is applied
// while `learning`; the owner can keep it for good or remove it, and a removed one never returns.
export const learnedPreferenceSchema = z.object({
  id: z.string().uuid(),
  // What it shapes, in plain words: "Images", "Captions".
  appliesTo: z.string(),
  guidance: z.string(),
  status: z.enum(['learning', 'kept']),
  // How many of the owner's recent ratings or edits support it, out of how many.
  supporting: z.number().int().nonnegative(),
  window: z.number().int().nonnegative(),
  updatedAt: z.string().datetime(),
});
export type LearnedPreference = z.infer<typeof learnedPreferenceSchema>;

export const learnedPreferenceListSchema = z.object({ preferences: z.array(learnedPreferenceSchema) });
export type LearnedPreferenceList = z.infer<typeof learnedPreferenceListSchema>;

export const keepLearnedPreferenceSchema = z.object({ keep: z.literal(true) }).strict();
export type KeepLearnedPreference = z.infer<typeof keepLearnedPreferenceSchema>;
