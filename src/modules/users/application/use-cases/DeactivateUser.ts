import { Result, ok, err } from "@shared/domain/Result";
import { DomainError } from "@shared/domain/DomainError";
import { FutureCoverage, UserRepository } from "@users/domain/ports/UserRepository";
import { AccountCommand, findManagedUser } from "@users/application/use-cases/accountCommand";

export class DeactivateUser {
  constructor(private readonly repo: UserRepository) {}

  async execute(
    cmd: AccountCommand & { now: Date },
  ): Promise<Result<{ futureCoverages: FutureCoverage[] }, DomainError>> {
    const found = await findManagedUser(this.repo, cmd);
    if (!found.isOk) return err(found.error);

    await this.repo.deactivate(cmd.userId, cmd.now);
    await this.repo.invalidatePasswordResetTokens(cmd.userId);
    return ok({ futureCoverages: await this.repo.listFutureCoverages(cmd.userId, cmd.now) });
  }
}
