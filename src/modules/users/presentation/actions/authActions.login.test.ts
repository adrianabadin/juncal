import { describe, it, expect, vi } from "vitest";

vi.mock("argon2", () => ({ default: { verify: async () => true, hash: async () => "h" } }));
vi.mock("@users/presentation/session", () => ({
  createSession: async () => {
    throw new Error("Falta la variable de entorno SESSION_SECRET");
  },
  destroySession: vi.fn(),
  getCurrentActor: vi.fn(),
}));
vi.mock("@users/infrastructure/persistence/PrismaUserRepository", () => ({
  PrismaUserRepository: class {
    findByEmail = async () => ({ id: "u1", passwordHash: "h", isDeactivated: false });
  },
}));

import { loginAction } from "@users/presentation/actions/authActions";

describe("loginAction", () => {
  it("muestra un error legible si no se puede crear la sesión", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await loginAction({ email: "a@x.com", password: "secret12" });
    expect(r).toEqual({ ok: false, error: "No se pudo iniciar la sesión. Avisá al administrador." });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
