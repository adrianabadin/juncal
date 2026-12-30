import { Result, err } from "@shared/domain/Result";
import { DomainError } from "@shared/domain/DomainError";
import { ShiftReplacement } from "@shift-replacements/domain/entities/ShiftReplacement";
import { ShiftReplacementRepository } from "@shift-replacements/domain/ports/ShiftReplacementRepository";
import { AbsenceReasonRepository } from "@absence-reasons/domain/ports/AbsenceReasonRepository";
import {
  HasSpecialty,
  RequestAbsence,
  RequestAbsenceCommand,
} from "@shift-replacements/application/use-cases/RequestAbsence";

/** Cuenta activa y no dada de baja. */
export type IsAvailable = (userId: string) => Promise<boolean>;

export type RequestAbsenceForUserCommand = Omit<RequestAbsenceCommand, "isActive"> & {
  actorIsCoordinator: boolean;
};

// El coordinador carga la solicitud de un profesional, sin reemplazante.
export class RequestAbsenceForUser {
  constructor(
    private readonly repo: ShiftReplacementRepository,
    private readonly hasSpecialty: HasSpecialty,
    private readonly reasons: AbsenceReasonRepository,
    private readonly isAvailable: IsAvailable,
  ) {}

  async execute(
    cmd: RequestAbsenceForUserCommand,
  ): Promise<Result<ShiftReplacement, DomainError>> {
    if (!cmd.actorIsCoordinator)
      return err(new DomainError("FORBIDDEN", "Solo el coordinador carga solicitudes de otros"));
    if (!(await this.isAvailable(cmd.requesterId)))
      return err(new DomainError("INACTIVE_USER", "El profesional no está activo"));
    if (!(await this.hasSpecialty(cmd.requesterId, cmd.specialtyId)))
      return err(new DomainError("SPECIALTY_NOT_OWNED", "El profesional no tiene esa especialidad"));

    return new RequestAbsence(this.repo, this.hasSpecialty, this.reasons).execute({
      ...cmd,
      isActive: true,
    });
  }
}
