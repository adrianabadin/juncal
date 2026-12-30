import { Result, ok, err } from "@shared/domain/Result";
import { DomainError } from "@shared/domain/DomainError";
import { ShiftReplacement } from "@shift-replacements/domain/entities/ShiftReplacement";
import { ShiftReplacementRepository } from "@shift-replacements/domain/ports/ShiftReplacementRepository";
import { sendConfirmationEmails } from "@shift-replacements/application/use-cases/ResolveRequest";
import { HasSpecialty } from "@shift-replacements/application/use-cases/RequestAbsence";
import { IsAvailable } from "@shift-replacements/application/use-cases/RequestAbsenceForUser";

export interface CoverUnclaimedShiftCommand {
  actorIsCoordinator: boolean;
  coordinatorId: string;
  shiftId: string;
  applicantId: string;
}

// El coordinador cubre el turno completo de una solicitud sin postulantes y la aprueba.
export class CoverUnclaimedShift {
  constructor(
    private readonly repo: ShiftReplacementRepository,
    private readonly hasSpecialty: HasSpecialty,
    private readonly isAvailable: IsAvailable,
  ) {}

  async execute(
    cmd: CoverUnclaimedShiftCommand,
  ): Promise<Result<ShiftReplacement, DomainError>> {
    if (!cmd.actorIsCoordinator)
      return err(new DomainError("FORBIDDEN", "Solo el coordinador asigna compulsivos"));

    const shift = await this.repo.findById(cmd.shiftId);
    if (!shift) return err(new DomainError("SHIFT_NOT_FOUND", "Solicitud inexistente"));
    if (!shift.isOpen)
      return err(new DomainError("SHIFT_NOT_OPEN", "La solicitud ya está cerrada"));
    if ((await this.repo.listCoverages(shift.id)).length > 0)
      return err(new DomainError("REQUEST_HAS_COVERAGES", "La solicitud ya tiene postulantes"));
    if (cmd.applicantId === shift.requesterId)
      return err(
        new DomainError("SELF_REPLACEMENT", "El reemplazante no puede ser el mismo que el ausente"),
      );
    if (!(await this.isAvailable(cmd.applicantId)))
      return err(new DomainError("INACTIVE_USER", "El profesional no está activo"));
    if (!(await this.hasSpecialty(cmd.applicantId, shift.specialtyId)))
      return err(new DomainError("SPECIALTY_NOT_OWNED", "El profesional no tiene esa especialidad"));

    const busy = await this.repo.findOverlappingCoverages(
      cmd.applicantId,
      shift.requesterStart,
      shift.requesterEnd,
    );
    if (busy.length > 0)
      return err(
        new DomainError("DUPLICATE_COVERAGE", "El profesional ya cubre otro turno en ese período"),
      );

    const covered = await this.repo.coverOpenUnclaimed(shift, cmd.coordinatorId, cmd.applicantId);
    if (!covered)
      return err(new DomainError("SHIFT_CHANGED", "La solicitud cambió. Actualizá la página"));

    await sendConfirmationEmails(this.repo, covered);
    return ok(covered);
  }
}
