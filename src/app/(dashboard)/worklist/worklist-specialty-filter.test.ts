import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { filterRequestableSpecialties } from "./filterRequestableSpecialties";

/**
 * Behavior contract for the "Nueva solicitud" specialty selector.
 *
 * In the Listado de Solicitudes dashboard, the only specialties the user
 * should be able to pick when creating a new absence request are the ones
 * the user actually covers (the rows in user_specialty for the current
 * actor). The server-side validation in RequestAbsence (HasSpecialty) still
 * rejects unauthorized specialty IDs at the action boundary, but the UI must
 * not offer them as options in the first place.
 *
 * `page.tsx` delegates this scoping to the pure `filterRequestableSpecialties`
 * helper, so we test the actual outputs here instead of grepping source.
 */

const EMERGENTOLOGIA = { id: "s-emerg", name: "Emergentología" };
const CARDIOLOGIA = { id: "s-cardio", name: "Cardiología" };
const PEDIATRIA = { id: "s-pedia", name: "Pediatría" };

const ALL = [EMERGENTOLOGIA, CARDIOLOGIA, PEDIATRIA];
const worklistPageSource = () =>
  readFileSync(
    join(__dirname, "page.tsx"),
    "utf8",
  );

function jsxSelfClosingElement(source: string, name: string): string {
  const match = source.match(new RegExp(`<${name}\\b[\\s\\S]*?/>`));
  expect(match, `Expected <${name} /> in worklist page`).not.toBeNull();
  return match![0];
}

describe("filterRequestableSpecialties — Nueva solicitud selector", () => {
  it("a user with one owned specialty gets only that specialty", () => {
    const result = filterRequestableSpecialties(ALL, ["s-emerg"]);
    expect(result).toEqual([EMERGENTOLOGIA]);
  });

  it("a user with multiple owned specialties gets only those", () => {
    const result = filterRequestableSpecialties(ALL, ["s-emerg", "s-pedia"]);
    expect(result).toEqual([EMERGENTOLOGIA, PEDIATRIA]);
  });

  it("preserves the original specialty order", () => {
    const result = filterRequestableSpecialties(ALL, ["s-pedia", "s-emerg"]);
    expect(result).toEqual([EMERGENTOLOGIA, PEDIATRIA]);
  });

  it("a user with zero owned specialties gets an empty list", () => {
    const result = filterRequestableSpecialties(ALL, []);
    expect(result).toEqual([]);
  });

  it("ignores owned IDs that are not in the specialty list (e.g. tampered)", () => {
    const result = filterRequestableSpecialties(ALL, ["s-emerg", "s-ghost"]);
    expect(result).toEqual([EMERGENTOLOGIA]);
  });

  it("accepts a Set of owned IDs as well as an array", () => {
    const result = filterRequestableSpecialties(ALL, new Set(["s-cardio"]));
    expect(result).toEqual([CARDIOLOGIA]);
  });

  it("does not mutate the input specialties array (browse list stays intact)", () => {
    const browse = [...ALL];
    filterRequestableSpecialties(browse, ["s-emerg"]);
    expect(browse).toEqual(ALL);
  });

  it("passes only filtered specialties to Nueva solicitud and keeps browse unfiltered", () => {
    const source = worklistPageSource();
    const requestButton = jsxSelfClosingElement(source, "RequestAbsenceButton");
    const openShiftsList = jsxSelfClosingElement(source, "OpenShiftsList");

    expect(requestButton).toContain("specialties={requestableSpecialties}");
    expect(openShiftsList).toContain("specialties={specialties}");
  });
});
