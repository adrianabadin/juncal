import { Result, ok, err } from "@shared/domain/Result";
import { DomainError } from "@shared/domain/DomainError";
import { UserRepository } from "@users/domain/ports/UserRepository";
import { AccountCommand, findManagedUser } from "@users/application/use-cases/accountCommand";

export class DeleteUser {
  constructor(private readonly repo: UserRepository) {}

  async execute(cmd: AccountCommand): Promise<Result<void, DomainError>> {
    const found = await findManagedUser(this.repo, cmd);
    if (!found.isOk) return err(found.error);
    if (await this.repo.hasHistory(cmd.userId))
      return err(new DomainError("HAS_HISTORY", "El usuario tiene historial: dalo de baja en lugar de borrarlo"));

    await this.repo.delete(cmd.userId);
    return ok(undefined);
  }
}
