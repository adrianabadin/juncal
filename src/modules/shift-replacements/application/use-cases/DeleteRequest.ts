import { Result, ok, err } from "@shared/domain/Result";
import { DomainError } from "@shared/domain/DomainError";
import { ShiftReplacement } from "@shift-replacements/domain/entities/ShiftReplacement";
import { ShiftCoverage } from "@shift-replacements/domain/entities/ShiftCoverage";
import { ShiftReplacementRepository } from "@shift-replacements/domain/ports/ShiftReplacementRepository";

export interface DeleteRequestCommand {
  actorIsCoordinator: boolean;
  shiftId: string;
}

export interface DeletedRequest {
  shift: ShiftReplacement;
  coverages: ShiftCoverage[];
}

export function deletionRecipients(
  requesterId: string,
  applicantIds: string[],
  coordinatorIds: string[],
  actorId: string,
): string[] {
  return [...new Set([requesterId, ...applicantIds, ...coordinatorIds])].filter(
    (id) => id !== actorId,
  );
}

// El coordinador elimina una solicitud abierta junto con sus postulaciones.
export class DeleteRequest {
  constructor(private readonly repo: ShiftReplacementRepository) {}

  async execute(cmd: DeleteRequestCommand): Promise<Result<DeletedRequest, DomainError>> {
    if (!cmd.actorIsCoordinator)
      return err(new DomainError("FORBIDDEN", "Solo el coordinador elimina solicitudes"));

    const shift = await this.repo.findById(cmd.shiftId);
    if (!shift) return err(new DomainError("SHIFT_NOT_FOUND", "Solicitud inexistente"));

    const coverages = await this.repo.deleteOpen(shift.id);
    if (!coverages)
      return err(new DomainError("SHIFT_NOT_OPEN", "La solicitud ya está cerrada"));

    return ok({ shift, coverages });
  }
}
