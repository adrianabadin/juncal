import { describe, it, expect, vi } from "vitest";
import { ForgotPassword } from "@users/application/use-cases/ForgotPassword";
import { InMemoryUserRepository } from "@users/infrastructure/persistence/InMemoryUserRepository";
import { Role } from "@users/domain/enums/Role";

async function setup() {
  const repo = new InMemoryUserRepository();
  const user = await repo.create({
    email: "ana@x.com", passwordHash: "h", name: "Ana", role: Role.BASE_PROFESSIONAL,
  });
  return { repo, user };
}

describe("ForgotPassword", () => {
  it("encuentra el email escrito con mayúsculas", async () => {
    const { repo } = await setup();
    const r = await new ForgotPassword(repo).execute("ANA@x.com");
    expect(r.isOk && r.value.token).toBeTruthy();
  });

  it("no crea enlaces para una cuenta dada de baja", async () => {
    const { repo, user } = await setup();
    await repo.deactivate(user.id, new Date());
    const spy = vi.spyOn(repo, "createPasswordResetToken");
    const r = await new ForgotPassword(repo).execute("ana@x.com");
    expect(r.isOk && r.value.token).toBe("");
    expect(spy).not.toHaveBeenCalled();
  });
});
