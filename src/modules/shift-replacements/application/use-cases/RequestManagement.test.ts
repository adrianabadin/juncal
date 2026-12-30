import { describe, it, expect, beforeEach } from "vitest";
import { EditRequest } from "@shift-replacements/application/use-cases/EditRequest";
import { DeleteRequest, deletionRecipients } from "@shift-replacements/application/use-cases/DeleteRequest";
import { RequestAbsenceForUser } from "@shift-replacements/application/use-cases/RequestAbsenceForUser";
import { CoverUnclaimedShift } from "@shift-replacements/application/use-cases/CoverUnclaimedShift";
import { InMemoryShiftReplacementRepository } from "@shift-replacements/infrastructure/persistence/InMemoryShiftReplacementRepository";
import { InMemoryAbsenceReasonRepository } from "@absence-reasons/infrastructure/persistence/InMemoryAbsenceReasonRepository";
import { PostulateForReplacement } from "@shift-replacements/application/use-cases/PostulateForReplacement";
import { editRequestSchema, postulateSchema } from "@shift-replacements/domain/schemas/shift-replacement.schema";
import { RequestState } from "@shift-replacements/domain/enums/RequestState";
import { CoverageOrigin } from "@shift-replacements/domain/enums/CoverageOrigin";

const at = (h: number) => new Date(`2030-01-01T${String(h).padStart(2, "0")}:00:00Z`);
const hasSpecialty = async (userId: string, specialtyId: string) => specialtyId === "s" || userId === "a2";
const available = async (userId: string) => userId !== "baja";

let repo: InMemoryShiftReplacementRepository;
let reasons: InMemoryAbsenceReasonRepository;
let reasonId: string;
let shiftId: string;

beforeEach(async () => {
  repo = new InMemoryShiftReplacementRepository();
  reasons = new InMemoryAbsenceReasonRepository();
  reasonId = (await reasons.create({ name: "Enfermedad", isDefault: true })).id;
  shiftId = (
    await repo.create({
      date: at(8), requesterId: "a", specialtyId: "s", moduleHours: 12, requesterStart: at(8),
      requesterEnd: at(20), state: RequestState.OPEN, resolvedById: null, absenceReasonId: reasonId,
      observation: null, bajoFactura: false,
    })
  ).id;
});

const claim = () =>
  repo.addCoverage({ shiftReplacementId: shiftId, applicantId: "b", start: at(8), end: at(20), origin: CoverageOrigin.POSTULATION });

describe("editar solicitud", () => {
  const edit = (over: object = {}) =>
    new EditRequest(repo, hasSpecialty, reasons).execute({
      actorId: "a", isActive: true, shiftId, specialtyId: "s", moduleHours: 6,
      requesterStart: at(10), requesterEnd: at(16), absenceReasonId: reasonId, observation: null,
      bajoFactura: true, ...over,
    });

  it("guarda todos los datos si no hay postulantes", async () => {
    expect((await edit()).isOk).toBe(true);
    const s = (await repo.findById(shiftId))!;
    expect([s.moduleHours, s.requesterStart, s.requesterEnd, s.date, s.bajoFactura]).toEqual([6, at(10), at(16), at(10), true]);
  });

  it.each([
    ["REQUEST_HAS_COVERAGES", async () => { await claim(); return {}; }],
    ["FORBIDDEN", async () => ({ actorId: "otro", actorIsCoordinator: false })],
    ["SHIFT_NOT_FOUND", async () => ({ shiftId: "nada" })],
    ["INACTIVE_USER", async () => ({ isActive: false })],
    ["INVALID_MODULE", async () => ({ moduleHours: 7 })],
    ["INVALID_WINDOW", async () => ({ requesterEnd: at(9) })],
    ["SPECIALTY_NOT_OWNED", async () => ({ specialtyId: "ajena" })],
    ["INVALID_MOTIVO", async () => ({ absenceReasonId: "nada" })],
  ])("rechaza con %s y no cambia nada", async (code, setup) => {
    const r = await edit(await setup());
    expect(!r.isOk && r.error.code).toBe(code);
    expect((await repo.findById(shiftId))!.requesterStart).toEqual(at(8));
  });

  it("el coordinador edita la de otro, validando la especialidad del solicitante", async () => {
    const asked: string[] = [];
    const uc = new EditRequest(repo, async (userId) => (asked.push(userId), true), reasons);
    const r = await uc.execute({
      actorId: "c", actorIsCoordinator: true, isActive: true, shiftId, specialtyId: "s", moduleHours: 6,
      requesterStart: at(10), requesterEnd: at(16), absenceReasonId: reasonId, observation: null, bajoFactura: false,
    });
    expect(r.isOk && [r.value.requesterId, r.value.moduleHours]).toEqual(["a", 6]);
    expect(asked).toEqual(["a"]);
  });

  it("el coordinador tampoco edita con postulantes", async () => {
    await claim();
    const r = await edit({ actorId: "c", actorIsCoordinator: true });
    expect(!r.isOk && r.error.message).toBe("Ya hay postulantes: hay que eliminar la solicitud y volver a cargarla");
  });

  it("rechaza una solicitud cerrada", async () => {
    (await repo.findById(shiftId))!.confirm("c");
    const r = await edit();
    expect(!r.isOk && r.error.code).toBe("SHIFT_NOT_OPEN");
  });
});

describe("eliminar solicitud", () => {
  const remove = (actorIsCoordinator = true) =>
    new DeleteRequest(repo).execute({ actorIsCoordinator, shiftId });

  it("elimina la solicitud y devuelve las postulaciones caídas", async () => {
    await claim();
    const r = await remove();
    expect(r.isOk && r.value.coverages.map((c) => c.applicantId)).toEqual(["b"]);
    expect(await repo.findById(shiftId)).toBeNull();
    expect(await repo.listCoverages(shiftId)).toEqual([]);
  });

  it("solo el coordinador", async () => {
    const r = await remove(false);
    expect(!r.isOk && r.error.code).toBe("FORBIDDEN");
    expect(await repo.findById(shiftId)).not.toBeNull();
  });

  it("no elimina una aprobada", async () => {
    (await repo.findById(shiftId))!.confirm("c");
    const r = await remove();
    expect(!r.isOk && r.error.code).toBe("SHIFT_NOT_OPEN");
    expect(await repo.findById(shiftId)).not.toBeNull();
  });

  it("avisa a postulantes, solicitante y demás coordinadores, sin repetir ni incluir al actor", () => {
    expect(deletionRecipients("a", ["b", "b", "c2"], ["yo", "c2", "c3"], "yo")).toEqual(["a", "b", "c2", "c3"]);
  });
});

describe("cargar a nombre de un profesional", () => {
  const load = (over: object = {}) =>
    new RequestAbsenceForUser(repo, hasSpecialty, reasons, available).execute({
      actorIsCoordinator: true, requesterId: "z", specialtyId: "s", moduleHours: 12,
      requesterStart: at(8), requesterEnd: at(20), absenceReasonId: reasonId, observation: null,
      bajoFactura: false, ...over,
    });

  it("crea una solicitud abierta sin reemplazante", async () => {
    const r = await load();
    expect(r.isOk && [r.value.requesterId, r.value.state]).toEqual(["z", RequestState.OPEN]);
    expect(r.isOk && (await repo.listCoverages(r.value.id))).toEqual([]);
  });

  it.each([
    ["FORBIDDEN", { actorIsCoordinator: false }],
    ["INACTIVE_USER", { requesterId: "baja" }],
    ["SPECIALTY_NOT_OWNED", { specialtyId: "ajena" }],
  ])("rechaza con %s", async (code, over) => {
    const r = await load(over);
    expect(!r.isOk && r.error.code).toBe(code);
    expect((await repo.listByState(RequestState.OPEN)).length).toBe(1);
  });
});

describe("cubrir una solicitud sin postulantes", () => {
  const cover = (over: object = {}) =>
    new CoverUnclaimedShift(repo, hasSpecialty, available).execute({
      actorIsCoordinator: true, coordinatorId: "c", shiftId, applicantId: "b", ...over,
    });

  it("cubre el turno completo y lo aprueba", async () => {
    expect((await cover()).isOk).toBe(true);
    const s = (await repo.findById(shiftId))!;
    expect([s.state, s.resolvedById]).toEqual([RequestState.CONFIRMED, "c"]);
    const [c] = await repo.listCoverages(shiftId);
    expect([c.applicantId, c.start, c.end, c.origin]).toEqual(["b", at(8), at(20), CoverageOrigin.COMPULSORY]);
    expect(await repo.listByState(RequestState.OPEN)).toEqual([]);
  });

  it.each([
    ["FORBIDDEN", { actorIsCoordinator: false }],
    ["SELF_REPLACEMENT", { applicantId: "a" }],
    ["INACTIVE_USER", { applicantId: "baja" }],
    ["SHIFT_NOT_FOUND", { shiftId: "nada" }],
  ])("rechaza con %s", async (code, over) => {
    const r = await cover(over);
    expect(!r.isOk && r.error.code).toBe(code);
    expect((await repo.findById(shiftId))!.state).toBe(RequestState.OPEN);
  });

  it("rechaza si ya tiene postulantes", async () => {
    await claim();
    const r = await cover({ applicantId: "d" });
    expect(!r.isOk && r.error.code).toBe("REQUEST_HAS_COVERAGES");
    expect((await repo.findById(shiftId))!.state).toBe(RequestState.OPEN);
  });

  it("rechaza a quien ya cubre otro turno en ese horario", async () => {
    await repo.addCoverage({ shiftReplacementId: "otra", applicantId: "b", start: at(12), end: at(14), origin: CoverageOrigin.POSTULATION });
    const r = await cover();
    expect(!r.isOk && r.error.code).toBe("DUPLICATE_COVERAGE");
  });

  it("rechaza a quien no tiene la especialidad", async () => {
    const uc = new CoverUnclaimedShift(repo, async () => false, available);
    const r = await uc.execute({ actorIsCoordinator: true, coordinatorId: "c", shiftId, applicantId: "b" });
    expect(!r.isOk && r.error.code).toBe("SPECIALTY_NOT_OWNED");
  });
});

describe("hallazgos de la revisión", () => {
  it.each([
    ["empieza antes", 7, 12],
    ["termina después", 12, 21],
  ])("no admite una postulación que %s del turno (página desactualizada)", async (_n, from, to) => {
    const r = await new PostulateForReplacement(repo, hasSpecialty).execute({
      shiftId, applicantId: "b", isActive: true, start: at(from), end: at(to),
    });
    expect(!r.isOk && r.error.code).toBe("OUTSIDE_SHIFT");
    expect(await repo.listCoverages(shiftId)).toEqual([]);
  });

  it("si la solicitud cambió después de leerla, cubrir no escribe nada", async () => {
    const seen = (await repo.findById(shiftId))!;
    await repo.updateOpenUnclaimed(shiftId, {
      date: at(9), specialtyId: "s", moduleHours: 6, requesterStart: at(9), requesterEnd: at(15),
      absenceReasonId: reasonId, observation: null, bajoFactura: false,
    });
    expect(await repo.coverOpenUnclaimed(seen, "c", "b")).toBeNull();
    expect((await repo.findById(shiftId))!.state).toBe(RequestState.OPEN);
    expect(await repo.listCoverages(shiftId)).toEqual([]);
  });

  it("dos coordinadores a la vez: cubre uno solo", async () => {
    const seen = (await repo.findById(shiftId))!;
    expect(await repo.coverOpenUnclaimed(seen, "c", "b")).not.toBeNull();
    expect(await repo.coverOpenUnclaimed(seen, "c2", "d")).toBeNull();
    expect((await repo.listCoverages(shiftId)).map((x) => x.applicantId)).toEqual(["b"]);
  });

  it("un turno hueco conserva su módulo al editarlo", async () => {
    const gap = await repo.create({
      date: at(15), requesterId: "a", specialtyId: "s", moduleHours: 5, requesterStart: at(15),
      requesterEnd: at(20), state: RequestState.OPEN, resolvedById: null, absenceReasonId: reasonId,
      observation: null, bajoFactura: false,
    });
    const r = await new EditRequest(repo, hasSpecialty, reasons).execute({
      actorId: "a", isActive: true, shiftId: gap.id, specialtyId: "s", moduleHours: 5,
      requesterStart: at(15), requesterEnd: at(20), absenceReasonId: reasonId, observation: null,
      bajoFactura: true,
    });
    expect(r.isOk && [r.value.moduleHours, r.value.bajoFactura]).toEqual([5, true]);
  });

  it("las horas sin zona se leen como UTC, igual que se muestran", () => {
    const parsed = postulateSchema.parse({ shiftId: "x", start: "2030-01-01T08:00", end: "2030-01-01T20:00" });
    expect([parsed.start, parsed.end]).toEqual([at(8), at(20)]);
    const edit = editRequestSchema.parse({
      shiftId: "x", specialtyId: "s", moduleHours: "5", requesterStart: "2030-01-01T15:00",
      requesterEnd: "2030-01-01T20:00", absenceReasonId: "r",
    });
    expect([edit.requesterStart, edit.moduleHours]).toEqual([at(15), 5]);
  });
});
