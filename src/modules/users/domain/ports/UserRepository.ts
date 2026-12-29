import { User } from "@users/domain/entities/User";
import { Role } from "@users/domain/enums/Role";

export interface CreateUserData {
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
  isActive?: boolean;
}

export interface FutureCoverage {
  start: Date;
  end: Date;
  specialty: string;
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  count(): Promise<number>;
  create(data: CreateUserData): Promise<User>;
  activateWithSpecialties(userId: string, specialtyIds: string[]): Promise<User>;
  listInactive(): Promise<User[]>;
  listActive(): Promise<User[]>;
  listActiveBySpecialty(specialtyId: string): Promise<User[]>;
  setRole(userId: string, role: Role): Promise<User>;
  updateSpecialties(userId: string, specialtyIds: string[]): Promise<void>;
  getUserSpecialtyIds(userId: string): Promise<string[]>;
  createPasswordResetToken(data: { token: string; userId: string; expiresAt: Date }): Promise<void>;
  findPasswordResetToken(token: string): Promise<{ userId: string; expiresAt: Date; used: boolean } | null>;
  markPasswordResetTokenUsed(token: string): Promise<void>;
  updatePassword(userId: string, passwordHash: string): Promise<void>;
  updateProfile(userId: string, data: { name: string; email: string }): Promise<User>;
  deactivate(userId: string, at: Date): Promise<User>;
  reactivate(userId: string, isActive: boolean): Promise<User>;
  delete(userId: string): Promise<void>;
  /** Solicitudes propias, coberturas o solicitudes resueltas. */
  hasHistory(userId: string): Promise<boolean>;
  /** Coberturas sin terminar en solicitudes abiertas o confirmadas. */
  listFutureCoverages(userId: string, now: Date): Promise<FutureCoverage[]>;
  listDeactivated(): Promise<User[]>;
  invalidatePasswordResetTokens(userId: string): Promise<void>;
}
