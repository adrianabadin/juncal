import { describe, it, expect, beforeEach } from "vitest";
import { UpdateProfile, UpdateProfileCommand } from "@users/application/use-cases/UpdateProfile";
import { changePasswordSchema } from "@users/domain/schemas/user.schema";
import { InMemoryUserRepository } from "@users/infrastructure/persistence/InMemoryUserRepository";
import { Role } from "@users/domain/enums/Role";

describe("UpdateProfile", () => {
  let repo: InMemoryUserRepository;
  let uc: UpdateProfile;
  let self: UpdateProfileCommand;

  beforeEach(async () => {
    repo = new InMemoryUserRepository();
    const ana = await repo.create({ email: "ana@x.com", passwordHash: "hash:secret12", name: "Ana", role: Role.BASE_PROFESSIONAL });
    await repo.create({ email: "bea@x.com", passwordHash: "h", name: "Bea", role: Role.BASE_PROFESSIONAL });
    uc = new UpdateProfile(repo, async (hash, plain) => hash === `hash:${plain}`);
    self = { actorId: ana.id, actorIsCoordinator: false, userId: ana.id, name: "Ana", email: "ana@x.com" };
  });

  const code = async (cmd: UpdateProfileCommand) => {
    const r = await uc.execute(cmd);
    return r.isOk ? "OK" : r.error.code;
  };

  it("cambia el nombre sin pedir contraseña", async () => {
    expect(await code({ ...self, name: "Ana María" })).toBe("OK");
    expect((await repo.findById(self.userId))?.name).toBe("Ana María");
  });
  it("pide la contraseña para cambiar el propio email", async () => {
    expect(await code({ ...self, email: "nueva@x.com" })).toBe("PASSWORD_REQUIRED");
    expect((await repo.findById(self.userId))?.email).toBe("ana@x.com");
  });
  it("rechaza una contraseña incorrecta", async () => {
    expect(await code({ ...self, email: "nueva@x.com", currentPassword: "mala" })).toBe("INVALID_PASSWORD");
  });
  it("guarda el email nuevo en minúsculas", async () => {
    expect(await code({ ...self, email: "Nueva@X.com", currentPassword: "secret12" })).toBe("OK");
    expect((await repo.findById(self.userId))?.email).toBe("nueva@x.com");
  });
  it("rechaza el email de otro escrito con mayúsculas", async () => {
    expect(await code({ ...self, email: "BEA@x.com", currentPassword: "secret12" })).toBe("EMAIL_TAKEN");
  });
  it("el mismo email en mayúsculas no es un cambio", async () => {
    expect(await code({ ...self, email: "ANA@x.com" })).toBe("OK");
  });
  it("cambiar el email invalida los enlaces de recuperación", async () => {
    await repo.createPasswordResetToken({ token: "t", userId: self.userId, expiresAt: new Date(Date.now() + 1000) });
    await code({ ...self, email: "nueva@x.com", currentPassword: "secret12" });
    expect((await repo.findPasswordResetToken("t"))?.used).toBe(true);
  });
  it("un profesional no puede editar a otro", async () => {
    expect(await code({ ...self, actorId: "otro" })).toBe("FORBIDDEN");
  });
  it("el coordinador cambia el email ajeno sin contraseña", async () => {
    expect(await code({ ...self, actorId: "coord", actorIsCoordinator: true, email: "z@x.com" })).toBe("OK");
  });
  it("editar a un dado de baja lo deja dado de baja", async () => {
    await repo.deactivate(self.userId, new Date());
    expect(await code({ ...self, actorId: "coord", actorIsCoordinator: true, name: "Z Z" })).toBe("OK");
    expect((await repo.findById(self.userId))?.isDeactivated).toBe(true);
  });
});

describe("changePasswordSchema", () => {
  it("rechaza 7 caracteres", () => {
    const r = changePasswordSchema.safeParse({ currentPassword: "x", newPassword: "1234567", confirm: "1234567" });
    expect(r.error?.issues[0]?.message).toBe("Mínimo 8 caracteres");
  });
  it("exige que coincidan", () => {
    const r = changePasswordSchema.safeParse({ currentPassword: "x", newPassword: "12345678", confirm: "87654321" });
    expect(r.error?.issues[0]?.message).toBe("Las contraseñas no coinciden");
  });
});
