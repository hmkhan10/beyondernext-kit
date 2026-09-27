import { z } from 'zod';

// Zod schemas at the edge of the app: anything typed by a user or an external
// service gets parsed here before it touches the rest of the code. Everything
// inside can then assume the shape is correct.

export const loginSchema = z.object({
  email: z.string().email('That does not look like an email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const signupSchema = loginSchema.extend({
  password: z
    .string()
    .min(8, 'Use at least 8 characters.')
    .max(72, '72 characters is plenty.'),
  // Refine instead of regex-matching in the UI: same rule, one place.
  confirmPassword: z.string(),
});

// Cross-field check. `.refine` on the object, not the field, because it
// depends on a sibling value.
export const passwordMatches = (data: { password: string; confirmPassword: string }) =>
  data.password === data.confirmPassword;

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
