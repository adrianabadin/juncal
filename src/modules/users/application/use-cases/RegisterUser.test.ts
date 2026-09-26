import { describe, it, expect, beforeEach } from "vitest";
import { RegisterUser } from "@users/application/use-cases/RegisterUser";
import { InMemoryUserRepository } from "@users/infrastructure/persistence/InMemoryUserRepository";
import { Role } from "@users/domain/enums/Role";

describe("RegisterUser", () => {
  let repo: InMemoryUserRepository;
  beforeEach(() => { repo = new InMemoryUserRepository(); });

  it("el primer usuario se auto-asigna COORDINATOR y queda activo", async () => {
    const uc = new RegisterUser(repo, async (p) => `hash:${p}`);
    const r = await uc.execute({ email: "admin@s.com", password: "secret12", name: "Admin" });
    expect(r.isOk).toBe(true);
    if (r.isOk) {
      expect(r.value.role).toBe(Role.COORDINATOR);
      expect(r.value.isActive).toBe(true);
      expect(r.value.passwordHash).toBe("hash:secret12");
    }
  });

  it("los usuarios siguientes quedan BASE_PROFESSIONAL e inactivos", async () => {
    const uc = new RegisterUser(repo, async (p) => `hash:${p}`);
    await uc.execute({ email: "admin@s.com", password: "secret12", name: "Admin" });
    const r = await uc.execute({ email: "doc@s.com", password: "secret12", name: "Doc" });
    expect(r.isOk).toBe(true);
    if (r.isOk) {
      expect(r.value.role).toBe(Role.BASE_PROFESSIONAL);
      expect(r.value.isActive).toBe(false);
      expect(r.value.passwordHash).toBe("hash:secret12");
    }
  });

  it("rechaza email duplicado", async () => {
    const uc = new RegisterUser(repo, async (p) => `hash:${p}`);
    await uc.execute({ email: "doc@s.com", password: "secret12", name: "Doc" });
    const r = await uc.execute({ email: "doc@s.com", password: "secret12", name: "Doc2" });
    expect(r.isOk).toBe(false);
    if (!r.isOk) expect(r.error.code).toBe("EMAIL_TAKEN");
  });
});
