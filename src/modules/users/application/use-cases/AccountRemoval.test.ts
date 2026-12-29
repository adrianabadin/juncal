import { describe, it, expect, beforeEach } from "vitest";
import { DeactivateUser } from "@users/application/use-cases/DeactivateUser";
import { ReactivateUser } from "@users/application/use-cases/ReactivateUser";
import { DeleteUser } from "@users/application/use-cases/DeleteUser";
import { ActivateUserWithSpecialties } from "@users/application/use-cases/ActivateUserWithSpecialties";
import { InMemoryUserRepository } from "@users/infrastructure/persistence/InMemoryUserRepository";
import { Role } from "@users/domain/enums/Role";

describe("baja, reactivación y borrado", () => {
  let repo: InMemoryUserRepository;
  let cmd: { actorId: string; actorIsCoordinator: boolean; userId: string };

  const add = (email: string, role: Role = Role.BASE_PROFESSIONAL) =>
    repo.create({ email, name: email, passwordHash: "h", role, isActive: true });

  beforeEach(async () => {
    repo = new InMemoryUserRepository();
    const u = await add("u@x.com");
    cmd = { actorId: "coord", actorIsCoordinator: true, userId: u.id };
  });

  const errorCode = (r: { isOk: boolean; error?: { code: string } }) => (r.isOk ? "OK" : r.error!.code);

  it("los tres rechazan a quien no es coordinador", async () => {
    const no = { ...cmd, actorIsCoordinator: false };
    expect(errorCode(await new DeactivateUser(repo).execute({ ...no, now: new Date() }))).toBe("FORBIDDEN");
    expect(errorCode(await new ReactivateUser(repo).execute(no))).toBe("FORBIDDEN");
    expect(errorCode(await new DeleteUser(repo).execute(no))).toBe("FORBIDDEN");
  });
  it("no permite darse de baja ni borrarse a uno mismo", async () => {
    const self = { ...cmd, actorId: cmd.userId };
    expect(errorCode(await new DeactivateUser(repo).execute({ ...self, now: new Date() }))).toBe("CANNOT_REMOVE_SELF");
    expect(errorCode(await new DeleteUser(repo).execute(self))).toBe("CANNOT_REMOVE_SELF");
  });
  it("la baja desactiva, detalla las coberturas futuras e invalida enlaces", async () => {
    const pending = [{ start: new Date("2030-01-01"), end: new Date("2030-01-02"), specialty: "Clínica" }];
    repo.seedHistory(cmd.userId, { hasHistory: true, futureCoverages: pending });
    await repo.createPasswordResetToken({ token: "t", userId: cmd.userId, expiresAt: new Date(Date.now() + 1000) });
    const r = await new DeactivateUser(repo).execute({ ...cmd, now: new Date() });
    expect(r.isOk && r.value.futureCoverages).toEqual(pending);
    expect((await repo.findById(cmd.userId))?.isActive).toBe(false);
    expect((await repo.findById(cmd.userId))?.isDeactivated).toBe(true);
    expect((await repo.findPasswordResetToken("t"))?.used).toBe(true);
  });
  it("reactivar con especialidades lo deja activo y las conserva", async () => {
    await repo.updateSpecialties(cmd.userId, ["s1"]);
    await repo.deactivate(cmd.userId, new Date());
    const r = await new ReactivateUser(repo).execute(cmd);
    expect(r.isOk && r.value.isActive).toBe(true);
    expect(await repo.getUserSpecialtyIds(cmd.userId)).toEqual(["s1"]);
  });
  it("reactivar a un profesional sin especialidades lo deja pendiente", async () => {
    await repo.deactivate(cmd.userId, new Date());
    const r = await new ReactivateUser(repo).execute(cmd);
    expect(r.isOk && r.value.isActive).toBe(false);
    expect(r.isOk && r.value.isDeactivated).toBe(false);
  });
  it("reactivar a un coordinador sin especialidades lo deja activo", async () => {
    const c = await add("c@x.com", Role.COORDINATOR);
    await repo.deactivate(c.id, new Date());
    const r = await new ReactivateUser(repo).execute({ ...cmd, userId: c.id });
    expect(r.isOk && r.value.isActive).toBe(true);
  });
  it("no borra a quien tiene historial", async () => {
    repo.seedHistory(cmd.userId, { hasHistory: true });
    expect(errorCode(await new DeleteUser(repo).execute(cmd))).toBe("HAS_HISTORY");
    expect(await repo.findById(cmd.userId)).not.toBeNull();
  });
  it("borra a quien no tiene historial", async () => {
    expect(errorCode(await new DeleteUser(repo).execute(cmd))).toBe("OK");
    expect(await repo.findById(cmd.userId)).toBeNull();
  });
  it("una pantalla vieja no puede activar a un dado de baja", async () => {
    await repo.deactivate(cmd.userId, new Date());
    const r = await new ActivateUserWithSpecialties(repo).execute({
      actorIsCoordinator: true, userId: cmd.userId, specialtyIds: ["s1"],
    });
    expect(errorCode(r)).toBe("USER_DEACTIVATED");
  });
});
