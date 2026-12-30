import { Result, err } from "@shared/domain/Result";
import { DomainError } from "@shared/domain/DomainError";
import { ShiftReplacement } from "@shift-replacements/domain/entities/ShiftReplacement";
import { ShiftReplacementRepository } from "@shift-replacements/domain/ports/ShiftReplacementRepository";
import { AssignCompulsoryCoverage } from "@shift-replacements/application/use-cases/AssignCompulsoryCoverage";
import { ResolveRequest } from "@shift-replacements/application/use-cases/ResolveRequest";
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

    const assigned = await new AssignCompulsoryCoverage(this.repo, async () => false).execute({
      actorIsCoordinator: true,
      shiftId: shift.id,
      applicantId: cmd.applicantId,
      start: shift.requesterStart,
      end: shift.requesterEnd,
    });
    if (!assigned.isOk) return err(assigned.error);

    return new ResolveRequest(this.repo).execute({
      shiftId: shift.id,
      action: "CONFIRM",
      coordinatorId: cmd.coordinatorId,
      actorIsCoordinator: true,
    });
  }
}
