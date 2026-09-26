import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryShiftReplacementRepository } from "@shift-replacements/infrastructure/persistence/InMemoryShiftReplacementRepository";
import { InMemoryAbsenceReasonRepository } from "@absence-reasons/infrastructure/persistence/InMemoryAbsenceReasonRepository";
import {
  RequestAbsence,
  type HasSpecialty,
} from "@shift-replacements/application/use-cases/RequestAbsence";

// Server-side authorization boundary test (defense-in-depth).
//
// The worklist UI hides specialties the user does not cover, but the real
// guarantee is the server: RequestAbsence MUST reject a specialty the actor
// does not own, even if a tampered/replayed request slips one past the UI.
//
// We exercise the REAL use case (not a mock of it) through its `hasSpecialty`
// DI seam, with a real in-memory repository, so the assertion proves the
// actual authorization branch — not a stubbed return value. We also assert
// that nothing is persisted on the rejection path.

const shiftStart = new Date("2026-07-01T08:00:00");
const shiftEnd = new Date("2026-07-01T20:00:00");

describe("RequestAbsence — server-side HasSpecialty authorization", () => {
  let repo: InMemoryShiftReplacementRepository;
  let reasons: InMemoryAbsenceReasonRepository;

  beforeEach(() => {
    repo = new InMemoryShiftReplacementRepository();
    reasons = new InMemoryAbsenceReasonRepository();
  });

  it("rejects with SPECIALTY_NOT_OWNED when the actor does not cover the specialty", async () => {
    const enfermedad = await reasons.create({ name: "Enfermedad", isDefault: true });
    // The actor covers nothing — every specialty check fails.
    const hasSpecialty: HasSpecialty = async () => false;
    const uc = new RequestAbsence(repo, hasSpecialty, reasons);

    const r = await uc.execute({
      requesterId: "req",
      isActive: true,
      specialtyId: "s-not-mine",
      moduleHours: 12,
      requesterStart: shiftStart,
      requesterEnd: shiftEnd,
      absenceReasonId: enfermedad.id,
      observation: null,
      bajoFactura: false,
    });

    expect(r.isOk).toBe(false);
    if (!r.isOk) expect(r.error.code).toBe("SPECIALTY_NOT_OWNED");

    // Nothing must have been written through the repository.
    const open = await repo.listOpenBySpecialty("s-not-mine");
    expect(open).toHaveLength(0);
  });

  it("forwards the exact (requesterId, specialtyId) pair to the authorization check", async () => {
    const enfermedad = await reasons.create({ name: "Enfermedad", isDefault: true });
    const calls: Array<[string, string]> = [];
    const hasSpecialty: HasSpecialty = async (userId, specialtyId) => {
      calls.push([userId, specialtyId]);
      return false;
    };
    const uc = new RequestAbsence(repo, hasSpecialty, reasons);

    await uc.execute({
      requesterId: "req-1",
      isActive: true,
      specialtyId: "s-emerg",
      moduleHours: 12,
      requesterStart: shiftStart,
      requesterEnd: shiftEnd,
      absenceReasonId: enfermedad.id,
      observation: null,
      bajoFactura: false,
    });

    expect(calls).toContainEqual(["req-1", "s-emerg"]);
  });

  it("allows the request and persists it when the actor DOES cover the specialty", async () => {
    const enfermedad = await reasons.create({ name: "Enfermedad", isDefault: true });
    // Only authorize the actor's own specialty; anything else is rejected.
    const hasSpecialty: HasSpecialty = async (userId, specialtyId) =>
      userId === "req" && specialtyId === "s-emerg";
    const uc = new RequestAbsence(repo, hasSpecialty, reasons);

    const r = await uc.execute({
      requesterId: "req",
      isActive: true,
      specialtyId: "s-emerg",
      moduleHours: 12,
      requesterStart: shiftStart,
      requesterEnd: shiftEnd,
      absenceReasonId: enfermedad.id,
      observation: null,
      bajoFactura: false,
    });

    expect(r.isOk).toBe(true);
    if (r.isOk) {
      expect(r.value.specialtyId).toBe("s-emerg");
      expect(r.value.requesterId).toBe("req");
    }

    const open = await repo.listOpenBySpecialty("s-emerg");
    expect(open).toHaveLength(1);
  });
});
