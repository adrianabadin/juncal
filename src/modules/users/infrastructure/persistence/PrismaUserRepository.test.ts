import { describe, it, expect, afterAll } from "vitest";
import { prisma } from "@shared/infrastructure/prisma/client";
import { PrismaUserRepository } from "./PrismaUserRepository";
import { PrismaSpecialtyRepository } from "@specialties/infrastructure/persistence/PrismaSpecialtyRepository";
import { prismaHasSpecialty } from "./prismaHasSpecialty";
import { prismaMailRecipients } from "./prismaUserStatus";
import { Role } from "@users/domain/enums/Role";

const userRepo = new PrismaUserRepository();
const specialtyRepo = new PrismaSpecialtyRepository();

const testEmail = `test-${Date.now()}@integration.test`;
const specialtyName = `TestSpecialty-${Date.now()}`;

let createdUserId: string | null = null;
let createdSpecialtyId: string | null = null;

afterAll(async () => {
  // Clean up in FK-safe order: userSpecialty rows are cascade-deleted with user
  if (createdUserId) {
    await prisma.user.deleteMany({ where: { id: createdUserId } });
  }
  if (createdSpecialtyId) {
    await prisma.specialty.deleteMany({ where: { id: createdSpecialtyId } });
  }
  await prisma.$disconnect();
});

describe("PrismaUserRepository – integration", () => {
  it("creates a user as inactive BASE_PROFESSIONAL", async () => {
    const user = await userRepo.create({
      email: testEmail,
      passwordHash: "hashed-pw",
      name: "Test User",
      role: Role.BASE_PROFESSIONAL,
    });

    createdUserId = user.id;

    expect(user.id).toBeTruthy();
    expect(user.email).toBe(testEmail);
    expect(user.isActive).toBe(false);
    expect(user.role).toBe(Role.BASE_PROFESSIONAL);
    expect(user.passwordHash).toBe("hashed-pw");
  });

  it("finds user by email", async () => {
    const found = await userRepo.findByEmail(testEmail);
    expect(found).not.toBeNull();
    expect(found!.id).toBe(createdUserId);
  });

  it("finds user by id", async () => {
    const found = await userRepo.findById(createdUserId!);
    expect(found).not.toBeNull();
    expect(found!.email).toBe(testEmail);
  });

  it("returns null for non-existent email", async () => {
    const found = await userRepo.findByEmail("nobody@nowhere.invalid");
    expect(found).toBeNull();
  });

  it("lists inactive users includes newly created user", async () => {
    const inactive = await userRepo.listInactive();
    const ids = inactive.map((u) => u.id);
    expect(ids).toContain(createdUserId);
  });

  it("activateWithSpecialties sets isActive=true and links specialty", async () => {
    const specialty = await specialtyRepo.create({
      name: specialtyName,
      description: null,
    });
    createdSpecialtyId = specialty.id;

    const activated = await userRepo.activateWithSpecialties(createdUserId!, [
      specialty.id,
    ]);

    expect(activated.isActive).toBe(true);
    expect(activated.id).toBe(createdUserId);

    const hasSpecialty = await prismaHasSpecialty(createdUserId!, specialty.id);
    expect(hasSpecialty).toBe(true);
  });

  it("prismaHasSpecialty returns false for non-existent link", async () => {
    const has = await prismaHasSpecialty(createdUserId!, "non-existent-specialty-id");
    expect(has).toBe(false);
  });

  it("activated user no longer appears in listInactive", async () => {
    const inactive = await userRepo.listInactive();
    const ids = inactive.map((u) => u.id);
    expect(ids).not.toContain(createdUserId);
  });
});

describe("PrismaUserRepository – baja e historial", () => {
  it("hasHistory es true cuando el usuario solo resolvió solicitudes", async () => {
    const stamp = Date.now();
    const requester = await userRepo.create({
      email: `req-${stamp}@integration.test`, passwordHash: "h", name: "Req", role: Role.BASE_PROFESSIONAL,
    });
    const resolver = await userRepo.create({
      email: `res-${stamp}@integration.test`, passwordHash: "h", name: "Res", role: Role.COORDINATOR,
    });
    const specialty = await specialtyRepo.create({ name: `Hist-${stamp}`, description: null });
    const date = new Date();
    const shift = await prisma.shiftReplacement.create({
      data: {
        date, requesterStart: date, requesterEnd: date, moduleHours: 12,
        requesterId: requester.id, resolvedById: resolver.id, specialtyId: specialty.id,
      },
    });
    try {
      expect(await userRepo.hasHistory(resolver.id)).toBe(true);
    } finally {
      await prisma.shiftReplacement.delete({ where: { id: shift.id } });
      await prisma.user.deleteMany({ where: { id: { in: [requester.id, resolver.id] } } });
      await prisma.specialty.delete({ where: { id: specialty.id } });
    }
  });
});

describe("PrismaUserRepository – efectos de la baja", () => {
  it("lista solo coberturas vigentes y saca al usuario de los destinatarios de correo", async () => {
    const stamp = Date.now();
    const user = await userRepo.create({
      email: `baja-${stamp}@integration.test`, passwordHash: "h", name: "Baja", role: Role.BASE_PROFESSIONAL,
    });
    const specialty = await specialtyRepo.create({ name: `Cob-${stamp}`, description: null });
    const now = new Date();
    const later = new Date(now.getTime() + 3_600_000);
    const shifts = await Promise.all(
      ["OPEN", "REJECTED"].map((state) =>
        prisma.shiftReplacement.create({
          data: {
            date: now, requesterStart: now, requesterEnd: later, moduleHours: 12, state,
            requesterId: user.id, specialtyId: specialty.id,
            coverages: { create: { applicantId: user.id, start: now, end: later } },
          },
        }),
      ),
    );
    try {
      expect(await userRepo.listFutureCoverages(user.id, now)).toEqual([
        { start: now, end: later, specialty: specialty.name },
      ]);
      expect((await prismaMailRecipients([user.id])).map((u) => u.id)).toEqual([user.id]);
      await userRepo.deactivate(user.id, now);
      expect(await prismaMailRecipients([user.id])).toEqual([]);
    } finally {
      await prisma.shiftReplacement.deleteMany({ where: { id: { in: shifts.map((s) => s.id) } } });
      await prisma.user.delete({ where: { id: user.id } });
      await prisma.specialty.delete({ where: { id: specialty.id } });
    }
  });
});
