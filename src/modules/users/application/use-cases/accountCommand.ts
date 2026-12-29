import { Result, ok, err } from "@shared/domain/Result";
import { DomainError } from "@shared/domain/DomainError";
import { User } from "@users/domain/entities/User";
import { UserRepository } from "@users/domain/ports/UserRepository";

export interface AccountCommand {
  actorId: string;
  actorIsCoordinator: boolean;
  userId: string;
}

/** Permiso y existencia, comunes a baja, reactivación y borrado. */
export async function findManagedUser(
  repo: UserRepository,
  cmd: AccountCommand,
  { allowSelf = false } = {},
): Promise<Result<User, DomainError>> {
  if (!cmd.actorIsCoordinator)
    return err(new DomainError("FORBIDDEN", "Solo el coordinador gestiona cuentas"));
  if (!allowSelf && cmd.actorId === cmd.userId)
    return err(new DomainError("CANNOT_REMOVE_SELF", "No podés darte de baja ni borrarte a vos mismo"));
  const user = await repo.findById(cmd.userId);
  if (!user) return err(new DomainError("USER_NOT_FOUND", "Usuario inexistente"));
  return ok(user);
}
