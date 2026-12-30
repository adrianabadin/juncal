import { Result, ok, err } from "@shared/domain/Result";
import { DomainError } from "@shared/domain/DomainError";
import { ShiftReplacement } from "@shift-replacements/domain/entities/ShiftReplacement";
import { isShiftModule } from "@shift-replacements/domain/enums/ShiftModule";
import { ShiftReplacementRepository } from "@shift-replacements/domain/ports/ShiftReplacementRepository";
import { AbsenceReasonRepository } from "@absence-reasons/domain/ports/AbsenceReasonRepository";
import { resolveMotivo } from "@shift-replacements/application/use-cases/resolveMotivo";
import {
  HasSpecialty,
  RequestAbsenceCommand,
} from "@shift-replacements/application/use-cases/RequestAbsence";

export type EditRequestCommand = Omit<RequestAbsenceCommand, "requesterId"> & {
  actorId: string;
  shiftId: string;
  actorIsCoordinator?: boolean;
};

const claimed = (actorIsCoordinator?: boolean) =>
  new DomainError(
    "REQUEST_HAS_COVERAGES",
    actorIsCoordinator
      ? "Ya hay postulantes: hay que eliminar la solicitud y volver a cargarla"
      : "Ya hay postulantes: pedile al coordinador que elimine la solicitud",
  );

// El solicitante (o el coordinador) corrige una solicitud mientras nadie se haya postulado.
export class EditRequest {
  constructor(
    private readonly repo: ShiftReplacementRepository,
    private readonly hasSpecialty: HasSpecialty,
    private readonly reasons: AbsenceReasonRepository,
  ) {}

  async execute(cmd: EditRequestCommand): Promise<Result<ShiftReplacement, DomainError>> {
    if (!cmd.isActive)
      return err(new DomainError("INACTIVE_USER", "Tu cuenta no está activa"));

    const shift = await this.repo.findById(cmd.shiftId);
    if (!shift) return err(new DomainError("SHIFT_NOT_FOUND", "Solicitud inexistente"));
    if (shift.requesterId !== cmd.actorId && !cmd.actorIsCoordinator)
      return err(new DomainError("FORBIDDEN", "Solo podés editar tus solicitudes"));
    if (!shift.isOpen)
      return err(new DomainError("SHIFT_NOT_OPEN", "La solicitud ya está cerrada"));
    if ((await this.repo.listCoverages(shift.id)).length > 0) return err(claimed(cmd.actorIsCoordinator));

    if (!isShiftModule(cmd.moduleHours) && cmd.moduleHours !== shift.moduleHours)
      return err(new DomainError("INVALID_MODULE", "El módulo debe ser de 6, 12 o 24 horas"));
    if (cmd.requesterEnd <= cmd.requesterStart)
      return err(new DomainError("INVALID_WINDOW", "La salida debe ser posterior a la entrada"));
    if (!(await this.hasSpecialty(shift.requesterId, cmd.specialtyId)))
      return err(new DomainError("SPECIALTY_NOT_OWNED", cmd.actorIsCoordinator ? "El profesional no tiene esa especialidad" : "No tenés esa especialidad asignada"));

    const motivo = await resolveMotivo(this.reasons, cmd.absenceReasonId, cmd.observation);
    if (!motivo.isOk) return err(motivo.error);

    const updated = await this.repo.updateOpenUnclaimed(shift.id, {
      date: cmd.requesterStart,
      specialtyId: cmd.specialtyId,
      moduleHours: cmd.moduleHours,
      requesterStart: cmd.requesterStart,
      requesterEnd: cmd.requesterEnd,
      absenceReasonId: motivo.value.absenceReasonId,
      observation: motivo.value.observation,
      bajoFactura: cmd.bajoFactura,
    });
    return updated ? ok(updated) : err(claimed(cmd.actorIsCoordinator));
  }
}
