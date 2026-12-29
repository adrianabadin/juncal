import { Result, ok, err } from "@shared/domain/Result";
import { DomainError } from "@shared/domain/DomainError";
import { User } from "@users/domain/entities/User";
import { UserRepository } from "@users/domain/ports/UserRepository";
import { PasswordVerifier } from "@users/application/use-cases/ChangePassword";

export interface UpdateProfileCommand {
  actorId: string;
  actorIsCoordinator: boolean;
  userId: string;
  name: string;
  email: string;
  currentPassword?: string;
}

export class UpdateProfile {
  constructor(
    private readonly repo: UserRepository,
    private readonly verifyPassword: PasswordVerifier,
  ) {}

  async execute(cmd: UpdateProfileCommand): Promise<Result<User, DomainError>> {
    const isSelf = cmd.actorId === cmd.userId;
    if (!isSelf && !cmd.actorIsCoordinator)
      return err(new DomainError("FORBIDDEN", "No podés editar este perfil"));

    const user = await this.repo.findById(cmd.userId);
    if (!user) return err(new DomainError("USER_NOT_FOUND", "Usuario inexistente"));

    const email = cmd.email.toLowerCase();
    const emailChanged = email !== user.email;
    if (emailChanged) {
      if (isSelf) {
        if (!cmd.currentPassword)
          return err(new DomainError("PASSWORD_REQUIRED", "Ingresá tu contraseña actual para cambiar el email"));
        if (!(await this.verifyPassword(user.passwordHash, cmd.currentPassword)))
          return err(new DomainError("INVALID_PASSWORD", "La contraseña actual es incorrecta"));
      }
      if (await this.repo.findByEmail(email))
        return err(new DomainError("EMAIL_TAKEN", "El email ya está registrado"));
    }

    try {
      const updated = await this.repo.updateProfile(cmd.userId, { name: cmd.name, email });
      if (emailChanged) await this.repo.invalidatePasswordResetTokens(cmd.userId);
      return ok(updated);
    } catch (e) {
      if (e instanceof DomainError) return err(e);
      throw e;
    }
  }
}
