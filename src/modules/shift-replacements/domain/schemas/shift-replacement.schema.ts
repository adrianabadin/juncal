import { z } from "zod";
import { SHIFT_MODULES } from "@shift-replacements/domain/enums/ShiftModule";

// `datetime-local` no trae zona y las horas se muestran en UTC: se leen como UTC
// para que no dependan de la zona del servidor.
const shiftDateTime = z.preprocess(
  (v) =>
    typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(v) ? `${v}Z` : v,
  z.coerce.date(),
);

const moduleHours = z.coerce
  .number()
  .refine(
    (n): n is (typeof SHIFT_MODULES)[number] =>
      (SHIFT_MODULES as readonly number[]).includes(n),
    "El módulo debe ser de 6, 12 o 24 horas",
  );

// Canonical name of the seeded reason that requires an observation. The id→name
// resolution is authoritative in the use-case (via the repository); the optional
// `absenceReasonName` lets the form mirror that rule client-side so the
// conditional observation textarea validates before submission.
export const OTROS_REASON_NAME = "Otros";

const absenceReasonId = z.string().min(1, "Seleccione un motivo");
const observation = z
  .string()
  .max(500, "La observación no puede superar 500 caracteres")
  .optional()
  .nullable()
  .transform((v) => v ?? null);
const absenceReasonName = z.string().optional();
const isDefault = z.boolean().optional();
const bajoFactura = z.boolean().default(false);

// Require an observation only when the motive name is exactly "Otros".
// Non-Otros motives (including non-default custom reasons) do NOT require
// observation — they are free to leave it null.
function requireObservationForCustomReason(
  d: {
    absenceReasonName?: string;
    isDefault?: boolean;
    observation: string | null;
  },
  ctx: z.RefinementCtx,
): void {
  const requiresObservation = d.absenceReasonName === OTROS_REASON_NAME;
  if (requiresObservation && !d.observation?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Ingrese una observación",
      path: ["observation"],
    });
  }
}

const requestFields = z.object({
  specialtyId: z.string().min(1),
  moduleHours,
  requesterStart: shiftDateTime,
  requesterEnd: shiftDateTime,
  absenceReasonId,
  absenceReasonName,
  isDefault,
  observation,
  bajoFactura,
});

const endAfterStart = {
  check: (d: { requesterStart: Date; requesterEnd: Date }) => d.requesterEnd > d.requesterStart,
  params: { message: "La salida debe ser posterior a la entrada", path: ["requesterEnd"] },
};

export const requestAbsenceSchema = requestFields
  .refine(endAfterStart.check, endAfterStart.params)
  .superRefine(requireObservationForCustomReason);
export type RequestAbsenceInput = z.infer<typeof requestAbsenceSchema>;

export const editRequestSchema = requestFields
  // Un turno "hueco" puede tener otro módulo; el caso de uso solo admite conservarlo.
  .extend({ shiftId: z.string().min(1), moduleHours: z.coerce.number().int().positive() })
  .refine(endAfterStart.check, endAfterStart.params)
  .superRefine(requireObservationForCustomReason);

export const requestAbsenceForSchema = requestFields
  .extend({ requesterId: z.string().min(1, "Seleccione un profesional") })
  .refine(endAfterStart.check, endAfterStart.params)
  .superRefine(requireObservationForCustomReason);

export const shiftIdSchema = z.object({ shiftId: z.string().min(1) });

export const coverShiftSchema = z.object({
  shiftId: z.string().min(1),
  applicantId: z.string().min(1, "Seleccione un profesional"),
});

export const postulateSchema = z
  .object({
    shiftId: z.string().min(1),
    start: shiftDateTime,
    end: shiftDateTime,
  })
  .refine((d) => d.end > d.start, {
    message: "La salida debe ser posterior a la entrada",
    path: ["end"],
  });
export type PostulateInput = z.infer<typeof postulateSchema>;

export const assignCompulsoryCoverageSchema = z
  .object({
    shiftId: z.string().min(1),
    applicantId: z.string().min(1),
    start: shiftDateTime,
    end: shiftDateTime,
  })
  .refine((d) => d.end > d.start, {
    message: "La salida debe ser posterior a la entrada",
    path: ["end"],
  });
export type AssignCompulsoryCoverageInput = z.infer<
  typeof assignCompulsoryCoverageSchema
>;

export const resolveRequestSchema = z.object({
  shiftId: z.string().min(1),
  action: z.enum(["CONFIRM", "REJECT_REQUEST"]),
});
export type ResolveRequestInput = z.infer<typeof resolveRequestSchema>;

export const removeCoverageSchema = z.object({
  coverageId: z.string().min(1),
});
export type RemoveCoverageInput = z.infer<typeof removeCoverageSchema>;

export const createCompulsorySchema = z
  .object({
    specialtyId: z.string().min(1),
    moduleHours,
    requesterStart: shiftDateTime,
    requesterEnd: shiftDateTime,
    requesterId: z.string().min(1),
    applicantId: z.string().min(1),
    coverageStart: shiftDateTime,
    coverageEnd: shiftDateTime,
    absenceReasonId,
    absenceReasonName,
    isDefault,
    observation,
    bajoFactura,
  })
  .refine((d) => d.requesterEnd > d.requesterStart, {
    message: "La salida del turno debe ser posterior a la entrada",
    path: ["requesterEnd"],
  })
  .refine((d) => d.coverageEnd > d.coverageStart, {
    message: "La salida de la cobertura debe ser posterior a la entrada",
    path: ["coverageEnd"],
  })
  .superRefine(requireObservationForCustomReason);
export type CreateCompulsoryInput = z.infer<typeof createCompulsorySchema>;
