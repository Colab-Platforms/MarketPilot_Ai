import { z } from 'zod';
import { verifyEmailSchema } from './auth';

// How long a deleted account can still be restored before it is removed for good.
export const ACCOUNT_RECOVERY_DAYS = 30;

export const deleteAccountSchema = z.object({ code: verifyEmailSchema.shape.code });

export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
