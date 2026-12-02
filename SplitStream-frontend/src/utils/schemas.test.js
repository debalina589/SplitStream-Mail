import { describe, it, expect } from 'vitest';
import { loginSchema, registerSchema } from './schemas';

describe('schemas', () => {
  it('validates login schema', () => {
    const invalidEmail = loginSchema.safeParse({ email: 'not-an-email', password: '123' });
    expect(invalidEmail.success).toBe(false);
    expect(invalidEmail.error.issues[0].message).toBe('Enter a valid email address.');

    const emptyPassword = loginSchema.safeParse({ email: 'user@example.com', password: '' });
    expect(emptyPassword.success).toBe(false);
    expect(emptyPassword.error.issues[0].message).toBe('Enter your password.');

    const valid = loginSchema.safeParse({ email: 'user@example.com', password: 'password123' });
    expect(valid.success).toBe(true);
  });

  it('validates register schema', () => {
    const shortName = registerSchema.safeParse({
      name: 'A',
      email: 'a@example.com',
      password: 'Password123',
      confirm: 'Password123',
      consent: true,
    });
    expect(shortName.success).toBe(false);

    const weakPassword = registerSchema.safeParse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'weak',
      confirm: 'weak',
      consent: true,
    });
    expect(weakPassword.success).toBe(false);

    const mismatch = registerSchema.safeParse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123',
      confirm: 'Password999',
      consent: true,
    });
    expect(mismatch.success).toBe(false);
    expect(mismatch.error.issues[0].message).toBe("Passwords don't match.");

    const noConsent = registerSchema.safeParse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123',
      confirm: 'Password123',
      consent: false,
    });
    expect(noConsent.success).toBe(false);
    expect(noConsent.error.issues[0].message).toBe('Please accept to continue.');

    const valid = registerSchema.safeParse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123',
      confirm: 'Password123',
      consent: true,
    });
    expect(valid.success).toBe(true);
  });
});

