import { describe, it, expect } from "vitest";
import { AssignCompulsoryCoverage } from "@shift-replacements/application/use-cases/AssignCompulsoryCoverage";
import { CreateCompulsoryReplacement } from "@shift-replacements/application/use-cases/CreateCompulsoryReplacement";
import { InMemoryShiftReplacementRepository } from "@shift-replacements/infrastructure/persistence/InMemoryShiftReplacementRepository";
import { InMemoryAbsenceReasonRepository } from "@absence-reasons/infrastructure/persistence/InMemoryAbsenceReasonRepository";

const gone = async (userId: string) => userId === "baja";
const window = { start: new Date("2030-01-01T08:00:00Z"), end: new Date("2030-01-01T20:00:00Z") };

const compulsory = {
  actorIsCoordinator: true, coordinatorId: "c", specialtyId: "s", moduleHours: 12,
  requesterStart: window.start, requesterEnd: window.end, coverageStart: window.start, coverageEnd: window.end,
  requesterId: "a", applicantId: "b", absenceReasonId: "r", observation: null, bajoFactura: false,
};

describe("cuentas dadas de baja en guardias", () => {
  it("no se le puede asignar una cobertura compulsiva", async () => {
    const uc = new AssignCompulsoryCoverage(new InMemoryShiftReplacementRepository(), gone);
    const r = await uc.execute({ actorIsCoordinator: true, shiftId: "x", applicantId: "baja", ...window });
    expect(!r.isOk && r.error.message).toBe("El profesional está dado de baja");
  });

  it.each(["applicantId", "requesterId"])("el reemplazo compulsivo rechaza un %s dado de baja", async (field) => {
    const repo = new InMemoryShiftReplacementRepository();
    const uc = new CreateCompulsoryReplacement(repo, new InMemoryAbsenceReasonRepository(), gone);
    const r = await uc.execute({ ...compulsory, [field]: "baja" });
    expect(!r.isOk && r.error.code).toBe("USER_DEACTIVATED");
  });
});
