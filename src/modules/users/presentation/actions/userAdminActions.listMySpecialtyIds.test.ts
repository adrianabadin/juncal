import { describe, it, expect, beforeEach, vi } from "vitest";

// Behavior test for listMySpecialtyIdsAction.
//
// The action has no DI seam (it reads the session via getCurrentActor and
// `new`s PrismaUserRepository directly), so we mock both server-only
// collaborators and assert the action's actual behavior:
//   - returns the current actor's specialty IDs from the repository
//   - rejects an unauthenticated caller
//   - is NOT coordinator-gated (any authenticated user may read their own)
//   - handles an empty list
//
// Unlike getUserSpecialtyIdsAction, this MUST work for any active user so the
// "Nueva solicitud" selector can scope itself.

const { getCurrentActorMock, getUserSpecialtyIdsMock } = vi.hoisted(() => ({
  getCurrentActorMock: vi.fn(),
  getUserSpecialtyIdsMock: vi.fn(),
}));

vi.mock("@users/presentation/session", () => ({
  getCurrentActor: getCurrentActorMock,
}));

vi.mock("@users/infrastructure/persistence/PrismaUserRepository", () => ({
  PrismaUserRepository: class {
    getUserSpecialtyIds = getUserSpecialtyIdsMock;
  },
}));

import { listMySpecialtyIdsAction } from "@users/presentation/actions/userAdminActions";

describe("listMySpecialtyIdsAction", () => {
  beforeEach(() => {
    getCurrentActorMock.mockReset();
    getUserSpecialtyIdsMock.mockReset();
  });

  it("returns the current actor's specialty IDs from the repository", async () => {
    getCurrentActorMock.mockResolvedValue({
      userId: "u-emerg",
      role: "DOCTOR",
      isActive: true,
      name: "Doc Emerg",
    });
    getUserSpecialtyIdsMock.mockResolvedValue(["s-emerg"]);

    const result = await listMySpecialtyIdsAction();

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toEqual(["s-emerg"]);
    // Must look up the ACTOR's own id, not an arbitrary one.
    expect(getUserSpecialtyIdsMock).toHaveBeenCalledWith("u-emerg");
  });

  it("rejects an unauthenticated caller without touching the repository", async () => {
    getCurrentActorMock.mockResolvedValue(null);

    const result = await listMySpecialtyIdsAction();

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("autenticado");
    expect(getUserSpecialtyIdsMock).not.toHaveBeenCalled();
  });

  it("works for a non-coordinator (any authenticated user)", async () => {
    getCurrentActorMock.mockResolvedValue({
      userId: "u-doc",
      role: "DOCTOR",
      isActive: true,
      name: "Doc",
    });
    getUserSpecialtyIdsMock.mockResolvedValue(["s-emerg", "s-pedia"]);

    const result = await listMySpecialtyIdsAction();

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toEqual(["s-emerg", "s-pedia"]);
  });

  it("handles an actor with no specialties (empty list)", async () => {
    getCurrentActorMock.mockResolvedValue({
      userId: "u-none",
      role: "DOCTOR",
      isActive: true,
      name: "No Specialties",
    });
    getUserSpecialtyIdsMock.mockResolvedValue([]);

    const result = await listMySpecialtyIdsAction();

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toEqual([]);
  });
});
