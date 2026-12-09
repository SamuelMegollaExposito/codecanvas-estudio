import bcrypt from 'bcryptjs';

/** Port for password hashing so the algorithm can change without touching the service. */
export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, hash: string): Promise<boolean>;
}

/**
 * @description bcrypt adapter. The cost factor controls how slow (and therefore how
 * brute-force resistant) each hash is: 10 ≈ 60–100 ms on a laptop.
 */
export class BcryptPasswordHasher implements PasswordHasher {
  constructor(private readonly cost = 10) {}

  hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, this.cost);
  }

  verify(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }
}
