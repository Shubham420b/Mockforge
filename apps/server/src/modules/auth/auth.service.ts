import type { AuthUser, LoginInput, RegisterInput } from '@mockforge/shared';

import { InvalidCredentialsError } from './auth.errors';
import type { PasswordHasher } from './password-hasher';
import type { UserRepository } from './user.repository';

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async register(input: RegisterInput): Promise<AuthUser> {
    const passwordHash = await this.hasher.hash(input.password);
    const user = await this.users.create(input.email.toLowerCase(), passwordHash);
    return { id: user.id, email: user.email };
  }

  async login(input: LoginInput): Promise<AuthUser> {
    const user = await this.users.findByEmail(input.email.toLowerCase());
    if (!user) {
      throw new InvalidCredentialsError();
    }
    const isValid = await this.hasher.verify(user.passwordHash, input.password);
    if (!isValid) {
      throw new InvalidCredentialsError();
    }
    return { id: user.id, email: user.email };
  }

  async getUserById(id: string): Promise<AuthUser | null> {
    const user = await this.users.findById(id);
    return user ? { id: user.id, email: user.email } : null;
  }
}
