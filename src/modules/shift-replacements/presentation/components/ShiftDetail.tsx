import { uncoveredGaps } from "@shift-replacements/domain/uncoveredGaps";
import type { PostulatedShiftDto, ShiftDto } from "@shift-replacements/presentation/actions/shiftActions";
import { formatShiftDateLabel, formatShiftTime } from "@shift-replacements/presentation/components/worklistFormat";

const range = (start: string, end: string) => `${formatShiftTime(start)} – ${formatShiftTime(end)}`;

interface ShiftDetailProps {
  shift: ShiftDto & { coverages?: PostulatedShiftDto["coverages"] };
  specialtyName: string;
}

/** Todo lo que el coordinador necesita ver antes de resolver una solicitud. */
export default function ShiftDetail({ shift, specialtyName }: ShiftDetailProps) {
  const coverages = shift.coverages ?? [];
  const gaps = uncoveredGaps(
    new Date(shift.requesterStart),
    new Date(shift.requesterEnd),
    coverages.map((c) => ({ start: new Date(c.start), end: new Date(c.end) })),
  );

  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium text-slate-900">
        {formatShiftDateLabel(shift.requesterStart)} · {range(shift.requesterStart, shift.requesterEnd)}
      </p>
      <p className="text-xs text-muted-foreground">
        Solicitante: <strong>{shift.requesterName}</strong> · Especialidad: {specialtyName} · Módulo:{" "}
        {shift.moduleHours}h
      </p>
      <p className="text-xs text-muted-foreground">
        Motivo: {shift.reasonName ?? "sin especificar"} · Bajo factura: {shift.bajoFactura ? "Sí" : "No"}
      </p>
      {shift.observation && (
        <p className="text-xs text-muted-foreground">Observación: {shift.observation}</p>
      )}
      {coverages.length > 0 && (
        <ul className="mt-1 flex flex-col gap-0.5 text-xs text-slate-700">
          {coverages.map((c) => (
            <li key={c.id}>
              Cubre <strong>{c.applicantName}</strong>: {range(c.start, c.end)} (
              {c.origin === "COMPULSORY" ? "compulsiva" : "postulación"})
            </li>
          ))}
        </ul>
      )}
      {gaps.length > 0 && (
        <p className="text-xs font-medium text-amber-700">
          Sin cubrir: {gaps.map((g) => range(g.start.toISOString(), g.end.toISOString())).join(", ")}
        </p>
      )}
    </div>
  );
}
