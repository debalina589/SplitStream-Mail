import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

export const registerSchema = z
  .object({
    name: z.string().min(2, 'Enter your name.').max(80),
    email: z.string().email('Enter a valid email address.'),
    password: z
      .string()
      .min(10, "Password doesn't meet the rules.")
      .regex(/[a-z]/, "Password doesn't meet the rules.")
      .regex(/[A-Z]/, "Password doesn't meet the rules.")
      .regex(/\d/, "Password doesn't meet the rules."),
    confirm: z.string(),
    consent: z.boolean().refine((val) => val === true, {
      message: 'Please accept to continue.',
    }),
  })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: "Passwords don't match.",
  });
