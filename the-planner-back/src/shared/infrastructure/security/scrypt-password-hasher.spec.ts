import { describe, expect, it } from 'vitest';
import { ScryptPasswordHasher } from './scrypt-password-hasher.js';

describe('ScryptPasswordHasher', () => {
  it('hashes with a salt and verifies the original password', async () => {
    const hasher = new ScryptPasswordHasher();

    const hash = await hasher.hash('Password123!');

    expect(hash).toMatch(/^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/);
    await expect(hasher.verify('Password123!', hash)).resolves.toBe(true);
    await expect(hasher.verify('password123!', hash)).resolves.toBe(false);
  });

  it('uses a fresh salt for every hash', async () => {
    const hasher = new ScryptPasswordHasher();

    const first = await hasher.hash('Password123!');
    const second = await hasher.hash('Password123!');

    expect(first).not.toBe(second);
    await expect(hasher.verify('Password123!', first)).resolves.toBe(true);
    await expect(hasher.verify('Password123!', second)).resolves.toBe(true);
  });

  it('rejects malformed stored hashes instead of throwing', async () => {
    const hasher = new ScryptPasswordHasher();

    await expect(hasher.verify('Password123!', 'plaintext')).resolves.toBe(
      false,
    );
    await expect(
      hasher.verify('Password123!', 'bcrypt:abc:def'),
    ).resolves.toBe(false);
    await expect(hasher.verify('Password123!', 'scrypt:salt-only')).resolves.toBe(
      false,
    );
    await expect(hasher.verify('Password123!', '')).resolves.toBe(false);
  });
});
