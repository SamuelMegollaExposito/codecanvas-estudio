import type { PrismaClient } from '@prisma/client';
import type { AccessTokenPayload } from '../../plugins/auth';
import { ConflictError, NotFoundError, UnauthorizedError } from '../../shared/errors/app-error';
import { sanitizePlainText } from '../../shared/security/sanitize';
import { publicUserSelect, toPublicUser, type PublicUserDto } from '../users/user.mapper';
import type { LoginInput, RegisterInput } from './auth.schemas';
import type { PasswordHasher } from './password-hasher';

/** Function able to turn claims into a signed JWT (provided by `@fastify/jwt`). */
export type TokenSigner = (payload: AccessTokenPayload) => string;

/** Response of register / login. */
export interface AuthResult {
  token: string;
  user: PublicUserDto;
}

/**
 * @description Authentication use cases: register, login and "who am I".
 * It receives its collaborators through the constructor (Dependency Injection), which keeps
 * it independent from Fastify and trivially testable.
 */
export class AuthService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly hasher: PasswordHasher,
    private readonly signToken: TokenSigner,
  ) {}

  /**
   * Creates a new account and returns a session token.
   *
   * @param input - Validated registration payload.
   * @returns The access token and the public user.
   * @throws {ConflictError} When the username or the email is already taken.
   */
  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ username: input.username }, { email: input.email }] },
      select: { username: true },
    });
    if (existing) {
      const field = existing.username === input.username ? 'username' : 'email';
      throw new ConflictError(`That ${field} is already registered`, { field });
    }

    const user = await this.prisma.user.create({
      data: {
        username: input.username,
        email: input.email,
        passwordHash: await this.hasher.hash(input.password),
        displayName: sanitizePlainText(input.displayName ?? input.username),
      },
      select: publicUserSelect,
    });
    return {
      token: this.signToken({ sub: user.id, username: user.username }),
      user: toPublicUser(user),
    };
  }

  /**
   * Verifies credentials. The error message is deliberately generic so an attacker
   * cannot learn whether the account exists (user enumeration).
   *
   * @param input - Email or username plus password.
   * @returns The access token and the public user.
   * @throws {UnauthorizedError} On unknown account or wrong password.
   */
  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email: input.identifier }, { username: input.identifier }] },
    });
    const valid = user ? await this.hasher.verify(input.password, user.passwordHash) : false;
    if (!user || !valid) throw new UnauthorizedError('Invalid credentials');
    return {
      token: this.signToken({ sub: user.id, username: user.username }),
      user: toPublicUser(user),
    };
  }

  /**
   * Returns the authenticated user's public profile plus private fields (email).
   *
   * @param userId - Id taken from the verified token.
   * @throws {NotFoundError} If the account was deleted after the token was issued.
   */
  async me(userId: string): Promise<PublicUserDto & { email: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundError('User');
    return { ...toPublicUser(user), email: user.email };
  }
}
