import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80, 'Name cannot exceed 80 characters.'),
    email: z.string().trim().email('Invalid email address.').toLowerCase(),
    password: z
      .string()
      .min(10, 'Password must be at least 10 characters long.')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
      .regex(/[0-9]/, 'Password must contain at least one digit.'),
    consent: z.boolean().optional().default(true),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Invalid email address.').toLowerCase(),
    password: z.string().min(1, 'Password is required.'),
  }),
});
