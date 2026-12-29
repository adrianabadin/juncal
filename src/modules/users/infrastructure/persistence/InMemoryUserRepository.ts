import { User } from "@users/domain/entities/User";
import { Role } from "@users/domain/enums/Role";
import { CreateUserData, FutureCoverage, UserRepository } from "@users/domain/ports/UserRepository";

export class InMemoryUserRepository implements UserRepository {
  private users: User[] = [];
  private specialtiesByUser = new Map<string, string[]>();
  private seq = 0;
  private history = new Map<string, { hasHistory?: boolean; futureCoverages?: FutureCoverage[] }>();
  private tokens = new Map<string, { userId: string; expiresAt: Date; used: boolean }>();

  /** Solo para pruebas: simula guardias y coberturas asociadas. */
  seedHistory(userId: string, data: { hasHistory?: boolean; futureCoverages?: FutureCoverage[] }): void {
    this.history.set(userId, data);
  }

  private replace(userId: string, changes: Partial<Parameters<typeof User.fromPersistence>[0]>): User {
    const i = this.users.findIndex((u) => u.id === userId);
    if (i < 0) throw new Error("not found");
    const u = this.users[i];
    this.users[i] = User.fromPersistence({
      id: u.id, email: u.email, name: u.name, passwordHash: u.passwordHash,
      isActive: u.isActive, role: u.role, deactivatedAt: u.deactivatedAt, ...changes,
    });
    return this.users[i];
  }

  async findById(id: string): Promise<User | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }
  async findByEmail(email: string): Promise<User | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }
  async count(): Promise<number> {
    return this.users.length;
  }
  async create(data: CreateUserData): Promise<User> {
    const user = User.fromPersistence({
      id: `u${++this.seq}`, email: data.email, passwordHash: data.passwordHash,
      name: data.name, isActive: data.isActive ?? false, role: data.role,
    });
    this.users.push(user);
    return user;
  }
  async activateWithSpecialties(userId: string, specialtyIds: string[]): Promise<User> {
    const u = await this.findById(userId);
    if (!u) throw new Error("not found");
    u.activate();
    this.specialtiesByUser.set(userId, [...specialtyIds]);
    return u;
  }
  async listInactive(): Promise<User[]> {
    return this.users.filter((u) => !u.isActive && !u.isDeactivated);
  }
  async listActive(): Promise<User[]> {
    return this.users.filter((u) => u.isActive);
  }
  async listActiveBySpecialty(specialtyId: string): Promise<User[]> {
    return this.users.filter(
      (u) =>
        u.isActive &&
        (this.specialtiesByUser.get(u.id)?.includes(specialtyId) ?? false),
    );
  }
  async setRole(userId: string, role: Role): Promise<User> {
    const u = await this.findById(userId);
    if (!u) throw new Error("not found");
    u.changeRole(role);
    return u;
  }
  async updateSpecialties(userId: string, specialtyIds: string[]): Promise<void> {
    this.specialtiesByUser.set(userId, [...specialtyIds]);
  }
  async getUserSpecialtyIds(userId: string): Promise<string[]> {
    return this.specialtiesByUser.get(userId) ?? [];
  }

  async createPasswordResetToken(data: { token: string; userId: string; expiresAt: Date }): Promise<void> {
    this.tokens.set(data.token, { userId: data.userId, expiresAt: data.expiresAt, used: false });
  }

  async findPasswordResetToken(token: string): Promise<{ userId: string; expiresAt: Date; used: boolean } | null> {
    return this.tokens.get(token) ?? null;
  }

  async markPasswordResetTokenUsed(token: string): Promise<void> {
    const t = this.tokens.get(token);
    if (t) t.used = true;
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    this.replace(userId, { passwordHash });
  }

  async updateProfile(userId: string, data: { name: string; email: string }): Promise<User> {
    return this.replace(userId, data);
  }

  async deactivate(userId: string, at: Date): Promise<User> {
    return this.replace(userId, { isActive: false, deactivatedAt: at });
  }

  async reactivate(userId: string, isActive: boolean): Promise<User> {
    return this.replace(userId, { isActive, deactivatedAt: null });
  }

  async delete(userId: string): Promise<void> {
    this.users = this.users.filter((u) => u.id !== userId);
    this.specialtiesByUser.delete(userId);
  }

  async hasHistory(userId: string): Promise<boolean> {
    return this.history.get(userId)?.hasHistory ?? false;
  }

  async listFutureCoverages(userId: string): Promise<FutureCoverage[]> {
    return this.history.get(userId)?.futureCoverages ?? [];
  }

  async listDeactivated(): Promise<User[]> {
    return this.users.filter((u) => u.isDeactivated);
  }

  async invalidatePasswordResetTokens(userId: string): Promise<void> {
    for (const t of this.tokens.values()) if (t.userId === userId) t.used = true;
  }
}
