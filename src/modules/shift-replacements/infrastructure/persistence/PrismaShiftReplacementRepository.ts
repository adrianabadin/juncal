import { prisma } from "@shared/infrastructure/prisma/client";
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
import {
  ShiftReplacementMapper,
  ShiftCoverageMapper,
} from "@shift-replacements/infrastructure/mappers/ShiftReplacementMapper";

export class PrismaShiftReplacementRepository
  implements ShiftReplacementRepository
{
  async findById(id: string): Promise<ShiftReplacement | null> {
    const row = await prisma.shiftReplacement.findUnique({ where: { id } });
    return row ? ShiftReplacementMapper.toDomain(row) : null;
  }

  async create(data: CreateShiftData): Promise<ShiftReplacement> {
    const row = await prisma.shiftReplacement.create({
      data: {
        date: data.date,
        state: data.state,
        requesterId: data.requesterId,
        specialtyId: data.specialtyId,
        moduleHours: data.moduleHours,
        requesterStart: data.requesterStart,
        requesterEnd: data.requesterEnd,
        resolvedById: data.resolvedById ?? null,
        absenceReasonId: data.absenceReasonId ?? null,
        observation: data.observation ?? null,
        bajoFactura: data.bajoFactura,
      },
    });
    return ShiftReplacementMapper.toDomain(row);
  }

  async save(shift: ShiftReplacement): Promise<ShiftReplacement> {
    const row = await prisma.shiftReplacement.update({
      where: { id: shift.id },
      data: {
        state: shift.state,
        resolvedById: shift.resolvedById ?? null,
      },
    });
    return ShiftReplacementMapper.toDomain(row);
  }

  async listOpenBySpecialty(specialtyId: string): Promise<ShiftReplacement[]> {
    const rows = await prisma.shiftReplacement.findMany({
      where: { specialtyId, state: RequestState.OPEN },
      orderBy: { requesterStart: "asc" },
    });
    return rows.map(ShiftReplacementMapper.toDomain);
  }

  async listByState(state: RequestState): Promise<ShiftReplacement[]> {
    const rows = await prisma.shiftReplacement.findMany({
      where: { state },
      orderBy: { requesterStart: "asc" },
    });
    return rows.map(ShiftReplacementMapper.toDomain);
  }

  async updateOpenUnclaimed(id: string, data: EditShiftData): Promise<ShiftReplacement | null> {
    // Condición y escritura en una sola sentencia: una postulación no puede colarse en el medio.
    const { count } = await prisma.shiftReplacement.updateMany({
      where: { id, state: RequestState.OPEN, coverages: { none: {} } },
      data,
    });
    return count === 0 ? null : this.findById(id);
  }

  async deleteOpen(id: string): Promise<ShiftCoverage[] | null> {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.shiftCoverage.findMany({ where: { shiftReplacementId: id } });
      // Las coberturas caen por `onDelete: Cascade`.
      const { count } = await tx.shiftReplacement.deleteMany({
        where: { id, state: RequestState.OPEN },
      });
      return count === 0 ? null : rows.map(ShiftCoverageMapper.toDomain);
    });
  }

  async coverOpenUnclaimed(
    seen: ShiftReplacement,
    coordinatorId: string,
    applicantId: string,
  ): Promise<ShiftReplacement | null> {
    const covered = await prisma.$transaction(async (tx) => {
      const { count } = await tx.shiftReplacement.updateMany({
        where: {
          id: seen.id,
          state: RequestState.OPEN,
          specialtyId: seen.specialtyId,
          requesterStart: seen.requesterStart,
          requesterEnd: seen.requesterEnd,
          coverages: { none: {} },
        },
        data: { state: RequestState.CONFIRMED, resolvedById: coordinatorId },
      });
      if (count === 0) return false;
      await tx.shiftCoverage.create({
        data: {
          shiftReplacementId: seen.id,
          applicantId,
          start: seen.requesterStart,
          end: seen.requesterEnd,
          origin: CoverageOrigin.COMPULSORY,
        },
      });
      return true;
    });
    return covered ? this.findById(seen.id) : null;
  }

  async addCoverage(data: CreateCoverageData): Promise<ShiftCoverage> {
    const row = await prisma.shiftCoverage.create({
      data: {
        shiftReplacementId: data.shiftReplacementId,
        applicantId: data.applicantId,
        start: data.start,
        end: data.end,
        origin: data.origin,
      },
    });
    return ShiftCoverageMapper.toDomain(row);
  }

  async removeCoverage(coverageId: string): Promise<void> {
    await prisma.shiftCoverage.delete({ where: { id: coverageId } });
  }

  async findCoverageById(coverageId: string): Promise<ShiftCoverage | null> {
    const row = await prisma.shiftCoverage.findUnique({
      where: { id: coverageId },
    });
    return row ? ShiftCoverageMapper.toDomain(row) : null;
  }

  async listCoverages(shiftReplacementId: string): Promise<ShiftCoverage[]> {
    const rows = await prisma.shiftCoverage.findMany({
      where: { shiftReplacementId },
      orderBy: { start: "asc" },
    });
    return rows.map(ShiftCoverageMapper.toDomain);
  }

  async findOverlappingCoverages(applicantId: string, start: Date, end: Date): Promise<ShiftCoverage[]> {
    const rows = await prisma.shiftCoverage.findMany({
      where: {
        applicantId,
        start: { lt: end },
        end: { gt: start },
      },
    });
    return rows.map(ShiftCoverageMapper.toDomain);
  }
}
