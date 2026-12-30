import { ShiftReplacement } from "@shift-replacements/domain/entities/ShiftReplacement";
import { ShiftCoverage } from "@shift-replacements/domain/entities/ShiftCoverage";
import { CoverageOrigin } from "@shift-replacements/domain/enums/CoverageOrigin";
import { RequestState } from "@shift-replacements/domain/enums/RequestState";
import {
  CreateCoverageData,
  CreateShiftData,
  EditShiftData,
  ShiftReplacementRepository,
} from "@shift-replacements/domain/ports/ShiftReplacementRepository";

export class InMemoryShiftReplacementRepository
  implements ShiftReplacementRepository
{
  private items: ShiftReplacement[] = [];
  private coverages: ShiftCoverage[] = [];
  private seq = 0;
  private covSeq = 0;

  async findById(id: string): Promise<ShiftReplacement | null> {
    return this.items.find((s) => s.id === id) ?? null;
  }
  async create(data: CreateShiftData): Promise<ShiftReplacement> {
    const s = ShiftReplacement.fromPersistence({
      id: `r${++this.seq}`,
      date: data.date,
      state: data.state,
      requesterId: data.requesterId,
      specialtyId: data.specialtyId,
      moduleHours: data.moduleHours,
      requesterStart: data.requesterStart,
      requesterEnd: data.requesterEnd,
      resolvedById: data.resolvedById,
      absenceReasonId: data.absenceReasonId,
      observation: data.observation,
      bajoFactura: data.bajoFactura,
    });
    this.items.push(s);
    return s;
  }
  async save(shift: ShiftReplacement): Promise<ShiftReplacement> {
    this.items = this.items.map((s) => (s.id === shift.id ? shift : s));
    return shift;
  }
  async listOpenBySpecialty(specialtyId: string): Promise<ShiftReplacement[]> {
    return this.items.filter(
      (s) => s.specialtyId === specialtyId && s.state === RequestState.OPEN,
    );
  }
  async listByState(state: RequestState): Promise<ShiftReplacement[]> {
    return this.items.filter((s) => s.state === state);
  }

  async updateOpenUnclaimed(id: string, data: EditShiftData): Promise<ShiftReplacement | null> {
    const current = await this.findById(id);
    if (!current?.isOpen || (await this.listCoverages(id)).length > 0) return null;
    const updated = ShiftReplacement.fromPersistence({
      ...data,
      id,
      requesterId: current.requesterId,
      state: current.state,
      resolvedById: current.resolvedById,
    });
    return this.save(updated);
  }
  async deleteOpen(id: string): Promise<ShiftCoverage[] | null> {
    const current = await this.findById(id);
    if (!current?.isOpen) return null;
    const dropped = await this.listCoverages(id);
    this.items = this.items.filter((s) => s.id !== id);
    this.coverages = this.coverages.filter((c) => c.shiftReplacementId !== id);
    return dropped;
  }

  async coverOpenUnclaimed(seen: ShiftReplacement, coordinatorId: string, applicantId: string) {
    const current = await this.findById(seen.id);
    if (
      !current?.isOpen ||
      current.specialtyId !== seen.specialtyId ||
      current.requesterStart.getTime() !== seen.requesterStart.getTime() ||
      current.requesterEnd.getTime() !== seen.requesterEnd.getTime() ||
      (await this.listCoverages(seen.id)).length > 0
    )
      return null;
    current.confirm(coordinatorId);
    await this.addCoverage({
      shiftReplacementId: current.id,
      applicantId,
      start: current.requesterStart,
      end: current.requesterEnd,
      origin: CoverageOrigin.COMPULSORY,
    });
    return current;
  }

  async addCoverage(data: CreateCoverageData): Promise<ShiftCoverage> {
    const c = ShiftCoverage.fromPersistence({
      id: `c${++this.covSeq}`,
      shiftReplacementId: data.shiftReplacementId,
      applicantId: data.applicantId,
      start: data.start,
      end: data.end,
      origin: data.origin,
    });
    this.coverages.push(c);
    return c;
  }
  async removeCoverage(coverageId: string): Promise<void> {
    this.coverages = this.coverages.filter((c) => c.id !== coverageId);
  }
  async findCoverageById(coverageId: string): Promise<ShiftCoverage | null> {
    return this.coverages.find((c) => c.id === coverageId) ?? null;
  }
  async listCoverages(shiftReplacementId: string): Promise<ShiftCoverage[]> {
    return this.coverages.filter(
      (c) => c.shiftReplacementId === shiftReplacementId,
    );
  }
  async findOverlappingCoverages(applicantId: string, start: Date, end: Date): Promise<ShiftCoverage[]> {
    return this.coverages.filter(
      (c) => c.applicantId === applicantId && c.start < end && c.end > start,
    );
  }
}
