import { ShiftReplacement } from "@shift-replacements/domain/entities/ShiftReplacement";
import { ShiftCoverage } from "@shift-replacements/domain/entities/ShiftCoverage";
import { RequestState } from "@shift-replacements/domain/enums/RequestState";
import { CoverageOrigin } from "@shift-replacements/domain/enums/CoverageOrigin";

export interface CreateShiftData {
  date: Date;
  requesterId: string;
  specialtyId: string;
  moduleHours: number;
  requesterStart: Date;
  requesterEnd: Date;
  state: RequestState;
  resolvedById: string | null;
  absenceReasonId: string | null;
  observation: string | null;
  bajoFactura: boolean;
}

export type EditShiftData = Omit<
  CreateShiftData,
  "requesterId" | "state" | "resolvedById"
>;

export interface CreateCoverageData {
  shiftReplacementId: string;
  applicantId: string;
  start: Date;
  end: Date;
  origin: CoverageOrigin;
}

export interface ShiftReplacementRepository {
  findById(id: string): Promise<ShiftReplacement | null>;
  create(data: CreateShiftData): Promise<ShiftReplacement>;
  save(shift: ShiftReplacement): Promise<ShiftReplacement>;
  listOpenBySpecialty(specialtyId: string): Promise<ShiftReplacement[]>;
  listByState(state: RequestState): Promise<ShiftReplacement[]>;
  // Ambas operan solo sobre solicitudes abiertas y devuelven null si ya no lo están.
  // `updateOpenUnclaimed` además exige que no haya ninguna cobertura.
  updateOpenUnclaimed(id: string, data: EditShiftData): Promise<ShiftReplacement | null>;
  deleteOpen(id: string): Promise<ShiftCoverage[] | null>;
  // Aprueba y cubre el turno completo en un solo paso. Devuelve null si la solicitud
  // cambió desde que se leyó (cerrada, con coberturas, otro horario o especialidad).
  coverOpenUnclaimed(
    seen: ShiftReplacement,
    coordinatorId: string,
    applicantId: string,
  ): Promise<ShiftReplacement | null>;

  addCoverage(data: CreateCoverageData): Promise<ShiftCoverage>;
  removeCoverage(coverageId: string): Promise<void>;
  findCoverageById(coverageId: string): Promise<ShiftCoverage | null>;
  listCoverages(shiftReplacementId: string): Promise<ShiftCoverage[]>;
  findOverlappingCoverages(applicantId: string, start: Date, end: Date): Promise<ShiftCoverage[]>;
}
