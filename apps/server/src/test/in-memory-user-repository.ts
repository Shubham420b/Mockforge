import { EmailAlreadyRegisteredError } from '../modules/auth/auth.errors';
import type { UserRecord, UserRepository } from '../modules/auth/user.repository';

export class InMemoryUserRepository implements UserRepository {
  private readonly users: UserRecord[] = [];
  private nextId = 1;

  create(email: string, passwordHash: string): Promise<UserRecord> {
    if (this.users.some((user) => user.email === email)) {
      return Promise.reject(new EmailAlreadyRegisteredError());
    }
    const user: UserRecord = { id: `user-${this.nextId++}`, email, passwordHash };
    this.users.push(user);
    return Promise.resolve(user);
  }

  findByEmail(email: string): Promise<UserRecord | null> {
    return Promise.resolve(this.users.find((user) => user.email === email) ?? null);
  }

  findById(id: string): Promise<UserRecord | null> {
    return Promise.resolve(this.users.find((user) => user.id === id) ?? null);
  }
}
