"use server";

import { ActionResult } from "@shared/presentation/ActionResult";
import {
  activateUserSchema,
  changeUserRoleSchema,
  updateSpecialtiesSchema,
  adminUpdateProfileSchema,
} from "@users/domain/schemas/user.schema";
import { Role } from "@users/domain/enums/Role";
import { ActivateUserWithSpecialties } from "@users/application/use-cases/ActivateUserWithSpecialties";
import { ChangeUserRole } from "@users/application/use-cases/ChangeUserRole";
import { UpdateUserSpecialties } from "@users/application/use-cases/UpdateUserSpecialties";
import { UpdateProfile } from "@users/application/use-cases/UpdateProfile";
import { DeactivateUser } from "@users/application/use-cases/DeactivateUser";
import { ReactivateUser } from "@users/application/use-cases/ReactivateUser";
import { DeleteUser } from "@users/application/use-cases/DeleteUser";
import { FutureCoverage } from "@users/domain/ports/UserRepository";
import { PrismaUserRepository } from "@users/infrastructure/persistence/PrismaUserRepository";
import { getCurrentActor } from "@users/presentation/session";

export interface InactiveUserDto {
  id: string;
  email: string;
  name: string;
}

export interface UserOptionDto {
  id: string;
  name: string;
  email: string;
}

export interface ActiveUserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export async function activateUserAction(input: unknown): Promise<ActionResult> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };

  const parsed = activateUserSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const repo = new PrismaUserRepository();
  const uc = new ActivateUserWithSpecialties(repo);
  const result = await uc.execute({
    actorIsCoordinator: actor.role === Role.COORDINATOR,
    userId: parsed.data.userId,
    specialtyIds: parsed.data.specialtyIds,
  });

  if (!result.isOk) {
    return { ok: false, error: result.error.message };
  }
  return { ok: true };
}

export async function listInactiveUsersAction(): Promise<ActionResult<InactiveUserDto[]>> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };
  if (actor.role !== Role.COORDINATOR) return { ok: false, error: "Acceso denegado" };

  const repo = new PrismaUserRepository();
  const users = await repo.listInactive();

  const data: InactiveUserDto[] = users.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
  }));

  return { ok: true, data };
}

export async function listActiveUsersAction(): Promise<
  ActionResult<ActiveUserDto[]>
> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };
  if (actor.role !== Role.COORDINATOR)
    return { ok: false, error: "Acceso denegado" };

  const repo = new PrismaUserRepository();
  const users = await repo.listActive();

  const data: ActiveUserDto[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
  }));

  return { ok: true, data };
}

export async function changeUserRoleAction(
  input: unknown,
): Promise<ActionResult<ActiveUserDto>> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };

  const parsed = changeUserRoleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    };
  }

  const repo = new PrismaUserRepository();
  const uc = new ChangeUserRole(repo);
  const result = await uc.execute({
    actorIsCoordinator: actor.role === Role.COORDINATOR,
    actorId: actor.userId,
    userId: parsed.data.userId,
    role: parsed.data.role,
  });

  if (!result.isOk) {
    return { ok: false, error: result.error.message };
  }

  const u = result.value;
  return {
    ok: true,
    data: { id: u.id, name: u.name, email: u.email, role: u.role },
  };
}

export async function listUsersBySpecialtyAction(
  specialtyId: unknown,
): Promise<ActionResult<UserOptionDto[]>> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };
  if (actor.role !== Role.COORDINATOR)
    return { ok: false, error: "Acceso denegado" };
  if (typeof specialtyId !== "string" || specialtyId.length === 0)
    return { ok: false, error: "Especialidad inválida" };

  const repo = new PrismaUserRepository();
  const users = await repo.listActiveBySpecialty(specialtyId);

  const data: UserOptionDto[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
  }));

  return { ok: true, data };
}

export async function updateUserSpecialtiesAction(
  input: unknown,
): Promise<ActionResult<void>> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };

  const parsed = updateSpecialtiesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    };
  }

  const repo = new PrismaUserRepository();
  const uc = new UpdateUserSpecialties(repo);
  const result = await uc.execute({
    actorIsCoordinator: actor.role === Role.COORDINATOR,
    userId: parsed.data.userId,
    specialtyIds: parsed.data.specialtyIds,
  });

  if (!result.isOk) {
    return { ok: false, error: result.error.message };
  }
  return { ok: true };
}

export async function getUserSpecialtyIdsAction(
  userId: unknown,
): Promise<ActionResult<string[]>> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };
  if (actor.role !== Role.COORDINATOR)
    return { ok: false, error: "Acceso denegado" };
  if (typeof userId !== "string" || userId.length === 0)
    return { ok: false, error: "Usuario inválido" };

  const repo = new PrismaUserRepository();
  const ids = await repo.getUserSpecialtyIds(userId);
  return { ok: true, data: ids };
}

// Returns the current actor's own specialty IDs. Unlike
// `getUserSpecialtyIdsAction`, this is NOT restricted to coordinators: any
// authenticated user needs to know which specialties they cover so the
// "Nueva solicitud" form can scope its specialty selector. The server-side
// `RequestAbsence` use case still rejects unauthorized specialty IDs at the
// action boundary — this is the UI half of that defense.
export async function listMySpecialtyIdsAction(): Promise<ActionResult<string[]>> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };

  const repo = new PrismaUserRepository();
  const ids = await repo.getUserSpecialtyIds(actor.userId);
  return { ok: true, data: ids };
}

export interface EditableUserDto {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  isDeactivated: boolean;
}

export async function getUserForEditAction(
  userId: unknown,
): Promise<ActionResult<EditableUserDto>> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };
  if (actor.role !== Role.COORDINATOR) return { ok: false, error: "Acceso denegado" };
  if (typeof userId !== "string" || userId.length === 0)
    return { ok: false, error: "Usuario inválido" };

  const u = await new PrismaUserRepository().findById(userId);
  if (!u) return { ok: false, error: "Usuario inexistente" };
  return {
    ok: true,
    data: { id: u.id, name: u.name, email: u.email, isActive: u.isActive, isDeactivated: u.isDeactivated },
  };
}

export async function adminUpdateProfileAction(input: unknown): Promise<ActionResult> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };
  if (actor.role !== Role.COORDINATOR) return { ok: false, error: "Acceso denegado" };

  const parsed = adminUpdateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  // El coordinador nunca toca contraseñas: el verificador no se usa para editar a otros,
  // y para su propio email debe ir por "Mi perfil".
  const uc = new UpdateProfile(new PrismaUserRepository(), async () => false);
  const result = await uc.execute({
    ...parsed.data,
    actorId: actor.userId,
    actorIsCoordinator: true,
  });

  if (!result.isOk) return { ok: false, error: result.error.message };
  return { ok: true };
}

/** Actor + userId validados para baja, reactivación y borrado. */
async function accountCommand(userId: unknown) {
  const actor = await getCurrentActor();
  if (!actor) return { error: "No autenticado" } as const;
  if (actor.role !== Role.COORDINATOR) return { error: "Acceso denegado" } as const;
  if (typeof userId !== "string" || userId.length === 0)
    return { error: "Usuario inválido" } as const;
  return { cmd: { actorId: actor.userId, actorIsCoordinator: true, userId } } as const;
}

export async function deactivateUserAction(
  userId: unknown,
): Promise<ActionResult<{ futureCoverages: FutureCoverage[] }>> {
  const input = await accountCommand(userId);
  if ("error" in input) return { ok: false, error: input.error! };
  const result = await new DeactivateUser(new PrismaUserRepository()).execute({
    ...input.cmd,
    now: new Date(),
  });
  if (!result.isOk) return { ok: false, error: result.error.message };
  return { ok: true, data: result.value };
}

export async function reactivateUserAction(userId: unknown): Promise<ActionResult> {
  const input = await accountCommand(userId);
  if ("error" in input) return { ok: false, error: input.error! };
  const result = await new ReactivateUser(new PrismaUserRepository()).execute(input.cmd);
  if (!result.isOk) return { ok: false, error: result.error.message };
  return { ok: true };
}

export async function deleteUserAction(
  userId: unknown,
): Promise<{ ok: true } | { ok: false; error: string; hasHistory?: boolean }> {
  const input = await accountCommand(userId);
  if ("error" in input) return { ok: false, error: input.error! };
  const result = await new DeleteUser(new PrismaUserRepository()).execute(input.cmd);
  if (!result.isOk) {
    return { ok: false, error: result.error.message, hasHistory: result.error.code === "HAS_HISTORY" };
  }
  return { ok: true };
}

export async function listDeactivatedUsersAction(): Promise<ActionResult<InactiveUserDto[]>> {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false, error: "No autenticado" };
  if (actor.role !== Role.COORDINATOR) return { ok: false, error: "Acceso denegado" };

  const users = await new PrismaUserRepository().listDeactivated();
  return { ok: true, data: users.map((u) => ({ id: u.id, email: u.email, name: u.name })) };
}
