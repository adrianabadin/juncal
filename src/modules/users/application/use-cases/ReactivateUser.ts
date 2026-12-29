import { Result, ok, err } from "@shared/domain/Result";
import { DomainError } from "@shared/domain/DomainError";
import { User } from "@users/domain/entities/User";
import { Role } from "@users/domain/enums/Role";
import { UserRepository } from "@users/domain/ports/UserRepository";
import { AccountCommand, findManagedUser } from "@users/application/use-cases/accountCommand";

export class ReactivateUser {
  constructor(private readonly repo: UserRepository) {}

  async execute(cmd: AccountCommand): Promise<Result<User, DomainError>> {
    const found = await findManagedUser(this.repo, cmd, { allowSelf: true });
    if (!found.isOk) return found;
    if (!found.value.isDeactivated) return found;

    // Un profesional sin especialidades vuelve a "pendiente"; coordinación y RRHH no las necesitan.
    const isActive =
      found.value.role !== Role.BASE_PROFESSIONAL ||
      (await this.repo.getUserSpecialtyIds(cmd.userId)).length > 0;
    return ok(await this.repo.reactivate(cmd.userId, isActive));
  }
}
