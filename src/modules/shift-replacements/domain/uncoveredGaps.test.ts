import { describe, it, expect } from "vitest";
import { uncoveredGaps } from "./uncoveredGaps";

const at = (h: number) => new Date(`2030-01-01T${String(h).padStart(2, "0")}:00:00Z`);
const span = (a: number, b: number) => ({ start: at(a), end: at(b) });

describe("horas sin cubrir", () => {
  it.each([
    ["sin coberturas, todo el turno", [], [span(8, 20)]],
    ["cobertura completa", [span(8, 20)], []],
    ["antes, entre medio y después", [span(14, 16), span(9, 12)], [span(8, 9), span(12, 14), span(16, 20)]],
    ["una cobertura dentro de otra no inventa huecos", [span(8, 20), span(9, 10)], []],
    ["coberturas fuera del turno se recortan", [span(6, 9), span(19, 22)], [span(9, 19)]],
  ])("%s", (_name, coverages, gaps) => {
    expect(uncoveredGaps(at(8), at(20), coverages)).toEqual(gaps);
  });
});
