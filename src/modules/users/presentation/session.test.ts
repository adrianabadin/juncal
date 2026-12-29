import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { signSession } from "@users/presentation/sessionToken";

const { cookieMock, findByIdMock } = vi.hoisted(() => ({
  cookieMock: vi.fn(),
  findByIdMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: cookieMock }) }));
vi.mock("@users/infrastructure/persistence/PrismaUserRepository", () => ({
  PrismaUserRepository: class {
    findById = findByIdMock;
  },
}));

import { getCurrentActor } from "@users/presentation/session";

const user = { id: "u1", role: "COORDINATOR", isActive: true, name: "Ana", isDeactivated: false };
const signed = () => ({ value: signSession("u1", "secreto", Date.now() + 60_000) });

describe("getCurrentActor", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secreto");
    findByIdMock.mockResolvedValue(user);
    cookieMock.mockReturnValue(signed());
  });
  afterEach(() => vi.unstubAllEnvs());

  it("reconoce una cookie firmada", async () => {
    expect((await getCurrentActor())?.userId).toBe("u1");
  });
  it("corta la sesión abierta de una cuenta dada de baja", async () => {
    findByIdMock.mockResolvedValue({ ...user, isDeactivated: true });
    expect(await getCurrentActor()).toBeNull();
  });
  it("vuelve al login, sin lanzar, si falta SESSION_SECRET", async () => {
    vi.stubEnv("SESSION_SECRET", "");
    expect(await getCurrentActor()).toBeNull();
  });
});
