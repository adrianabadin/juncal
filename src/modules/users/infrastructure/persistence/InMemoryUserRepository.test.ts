import { describe, it, expect } from "vitest";
import { InMemoryUserRepository } from "@users/infrastructure/persistence/InMemoryUserRepository";
import { Role } from "@users/domain/enums/Role";

const data = (email: string, name: string) => ({
  email, name, passwordHash: "h", role: Role.BASE_PROFESSIONAL,
});

describe("bajas en el repositorio", () => {
  it("listInactive no incluye dados de baja", async () => {
    const repo = new InMemoryUserRepository();
    const a = await repo.create(data("a@x.com", "A"));
    const b = await repo.create(data("b@x.com", "B"));
    await repo.deactivate(b.id, new Date());

    expect((await repo.listInactive()).map((u) => u.id)).toEqual([a.id]);
    expect((await repo.listDeactivated()).map((u) => u.id)).toEqual([b.id]);
  });
});
