import { describe, it, expect, beforeEach, vi } from "vitest";

const { getCurrentActorMock, updateProfileMock } = vi.hoisted(() => ({
  getCurrentActorMock: vi.fn(),
  updateProfileMock: vi.fn(),
}));

vi.mock("@users/presentation/session", () => ({ getCurrentActor: getCurrentActorMock }));
vi.mock("@users/infrastructure/persistence/PrismaUserRepository", () => ({
  PrismaUserRepository: class {
    updateProfile = updateProfileMock;
  },
}));

import {
  adminUpdateProfileAction,
  getUserForEditAction,
} from "@users/presentation/actions/userAdminActions";

describe("edición de perfiles por el coordinador", () => {
  beforeEach(() => {
    getCurrentActorMock.mockResolvedValue({ userId: "p1", role: "BASE_PROFESSIONAL" });
  });

  it("adminUpdateProfileAction rechaza a quien no es coordinador", async () => {
    const r = await adminUpdateProfileAction({ userId: "u2", name: "Zed", email: "z@x.com" });
    expect(r).toEqual({ ok: false, error: "Acceso denegado" });
    expect(updateProfileMock).not.toHaveBeenCalled();
  });

  it("getUserForEditAction rechaza a quien no es coordinador", async () => {
    expect(await getUserForEditAction("u2")).toEqual({ ok: false, error: "Acceso denegado" });
  });
});
