import { describe, it, expect } from "vitest";
import { ResetPassword } from "@users/application/use-cases/ResetPassword";
import { InMemoryUserRepository } from "@users/infrastructure/persistence/InMemoryUserRepository";

describe("ResetPassword", () => {
  it("rechaza en el servidor una contraseña de 7 caracteres", async () => {
    const repo = new InMemoryUserRepository();
    await repo.createPasswordResetToken({ token: "t", userId: "u1", expiresAt: new Date(Date.now() + 60_000) });
    const r = await new ResetPassword(repo, async (p) => p).execute("t", "1234567");
    expect(r.isOk).toBe(false);
    if (!r.isOk) expect([r.error.code, r.error.message]).toEqual(["WEAK_PASSWORD", "Mínimo 8 caracteres"]);
    expect((await repo.findPasswordResetToken("t"))?.used).toBe(false);
  });
});
