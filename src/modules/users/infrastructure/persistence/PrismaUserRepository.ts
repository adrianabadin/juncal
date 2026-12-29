import { prisma } from "@shared/infrastructure/prisma/client";
import { User } from "@users/domain/entities/User";
import { Role } from "@users/domain/enums/Role";
import { CreateUserData, FutureCoverage, UserRepository } from "@users/domain/ports/UserRepository";
import { DomainError } from "@shared/domain/DomainError";
import { UserMapper } from "@users/infrastructure/mappers/UserMapper";

export class PrismaUserRepository implements UserRepository {
  async findById(id: string): Promise<User | null> {
    const row = await prisma.user.findUnique({ where: { id } });
    return row ? UserMapper.toDomain(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await prisma.user.findUnique({ where: { email } });
    return row ? UserMapper.toDomain(row) : null;
  }

  async count(): Promise<number> {
    return prisma.user.count();
  }

  async create(data: CreateUserData): Promise<User> {
    const row = await prisma.user.create({
      data: {
        email: data.email,
        password: data.passwordHash,
        name: data.name,
        isActive: data.isActive ?? false,
        role: data.role,
      },
    });
    return UserMapper.toDomain(row);
  }

  async activateWithSpecialties(userId: string, specialtyIds: string[]): Promise<User> {
    const row = await prisma.$transaction(async (tx) => {
      await tx.userSpecialty.deleteMany({ where: { userId } });

      if (specialtyIds.length > 0) {
        await tx.userSpecialty.createMany({
          data: specialtyIds.map((specialtyId) => ({ userId, specialtyId })),
        });
      }

      return tx.user.update({
        where: { id: userId },
        data: { isActive: true },
      });
    });

    return UserMapper.toDomain(row);
  }

  async listInactive(): Promise<User[]> {
    const rows = await prisma.user.findMany({
      where: { isActive: false, deactivatedAt: null },
    });
    return rows.map(UserMapper.toDomain);
  }

  async listActive(): Promise<User[]> {
    const rows = await prisma.user.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
    return rows.map(UserMapper.toDomain);
  }

  async setRole(userId: string, role: Role): Promise<User> {
    const row = await prisma.user.update({
      where: { id: userId },
      data: { role },
    });
    return UserMapper.toDomain(row);
  }

  async listActiveBySpecialty(specialtyId: string): Promise<User[]> {
    const rows = await prisma.user.findMany({
      where: {
        isActive: true,
        specialties: { some: { specialtyId } },
      },
      orderBy: { name: "asc" },
    });
    return rows.map(UserMapper.toDomain);
  }

  async updateSpecialties(userId: string, specialtyIds: string[]): Promise<void> {
    await prisma.$transaction(async (tx) => {
      await tx.userSpecialty.deleteMany({ where: { userId } });
      if (specialtyIds.length > 0) {
        await tx.userSpecialty.createMany({
          data: specialtyIds.map((specialtyId) => ({ userId, specialtyId })),
        });
      }
    });
  }

  async getUserSpecialtyIds(userId: string): Promise<string[]> {
    const rows = await prisma.userSpecialty.findMany({
      where: { userId },
      select: { specialtyId: true },
    });
    return rows.map((r) => r.specialtyId);
  }

  async createPasswordResetToken(data: { token: string; userId: string; expiresAt: Date }): Promise<void> {
    await prisma.passwordResetToken.create({ data });
  }

  async findPasswordResetToken(token: string): Promise<{ userId: string; expiresAt: Date; used: boolean } | null> {
    const row = await prisma.passwordResetToken.findUnique({ where: { token } });
    return row ? { userId: row.userId, expiresAt: row.expiresAt, used: row.used } : null;
  }

  async markPasswordResetTokenUsed(token: string): Promise<void> {
    await prisma.passwordResetToken.update({ where: { token }, data: { used: true } });
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await prisma.user.update({ where: { id: userId }, data: { password: passwordHash } });
  }

  async updateProfile(userId: string, data: { name: string; email: string }): Promise<User> {
    try {
      const row = await prisma.user.update({ where: { id: userId }, data });
      return UserMapper.toDomain(row);
    } catch (e) {
      // Otro usuario tomó el email entre la verificación y el guardado.
      if ((e as { code?: string }).code === "P2002") {
        throw new DomainError("EMAIL_TAKEN", "El email ya está registrado");
      }
      throw e;
    }
  }

  async deactivate(userId: string, at: Date): Promise<User> {
    const row = await prisma.user.update({
      where: { id: userId },
      data: { isActive: false, deactivatedAt: at },
    });
    return UserMapper.toDomain(row);
  }

  async reactivate(userId: string, isActive: boolean): Promise<User> {
    const row = await prisma.user.update({
      where: { id: userId },
      data: { isActive, deactivatedAt: null },
    });
    return UserMapper.toDomain(row);
  }

  async delete(userId: string): Promise<void> {
    await prisma.user.delete({ where: { id: userId } });
  }

  async hasHistory(userId: string): Promise<boolean> {
    const [shifts, coverages] = await Promise.all([
      prisma.shiftReplacement.count({
        where: { OR: [{ requesterId: userId }, { resolvedById: userId }] },
      }),
      prisma.shiftCoverage.count({ where: { applicantId: userId } }),
    ]);
    return shifts + coverages > 0;
  }

  async listFutureCoverages(userId: string, now: Date): Promise<FutureCoverage[]> {
    const rows = await prisma.shiftCoverage.findMany({
      where: { applicantId: userId, end: { gt: now }, shift: { state: { in: ["OPEN", "CONFIRMED"] } } },
      orderBy: { start: "asc" },
      select: { start: true, end: true, shift: { select: { specialty: { select: { name: true } } } } },
    });
    return rows.map((r) => ({ start: r.start, end: r.end, specialty: r.shift.specialty.name }));
  }

  async listDeactivated(): Promise<User[]> {
    const rows = await prisma.user.findMany({
      where: { deactivatedAt: { not: null } },
      orderBy: { name: "asc" },
    });
    return rows.map(UserMapper.toDomain);
  }

  async invalidatePasswordResetTokens(userId: string): Promise<void> {
    await prisma.passwordResetToken.updateMany({
      where: { userId, used: false },
      data: { used: true },
    });
  }
}
