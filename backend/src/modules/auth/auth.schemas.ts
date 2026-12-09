import { z } from 'zod';

/** Usernames are URL-safe so profiles live at `/u/:username`. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(32)
  .regex(/^[a-z0-9_-]+$/, 'Only lowercase letters, numbers, "_" and "-" are allowed');

/** Body of `POST /api/auth/register`. */
export const registerSchema = z.object({
  username: usernameSchema,
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  displayName: z.string().trim().min(1).max(64).optional(),
});

/** Body of `POST /api/auth/login`. `identifier` accepts either the email or the username. */
export const loginSchema = z.object({
  identifier: z.string().trim().toLowerCase().min(3).max(254),
  password: z.string().min(1).max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
