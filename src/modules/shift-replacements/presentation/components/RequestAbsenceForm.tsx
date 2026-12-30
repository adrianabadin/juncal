"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  editRequestAction,
  requestAbsenceAction,
  requestAbsenceForAction,
} from "@shift-replacements/presentation/actions/shiftActions";
import {
  listUsersBySpecialtyAction,
  UserOptionDto,
} from "@users/presentation/actions/userAdminActions";
import {
  AbsenceReasonOption,
  absenceFormDefaults,
  isCustomReason,
  resolveAbsenceReasonName,
  visibleAbsenceReasons,
} from "@shift-replacements/presentation/components/absenceMotivoForm";
import { useToast } from "@shared/presentation/ui/Toast";
import Input from "@shared/presentation/ui/Input";
import Button from "@shared/presentation/ui/Button";

// moduleHours uses z.coerce.number() because HTML <select> always produces
// string values ("6", "12", "24"); coercion turns them into numbers and rejects
// non-numeric input. This field only assists autocomplete of requesterEnd;
// server-side validation (requestAbsenceSchema) enforces the allowed values.
const formSchema = z.object({
  requesterId: z.string().optional(),
  specialtyId: z.string().min(1, "Requerido"),
  moduleHours: z.coerce.number(),
  requesterStart: z.string().min(1, "Requerido"),
  requesterEnd: z.string().min(1, "Requerido"),
  absenceReasonId: z.string().min(1, "Seleccione un motivo"),
  observation: z.string().optional(),
  bajoFactura: z.boolean(),
});
// z.coerce.number() makes input (raw select string) differ from output (number),
// so the form is typed with both: raw values for fields, coerced values for submit.
type FormInput = z.input<typeof formSchema>;
type FormOutput = z.output<typeof formSchema>;

interface SpecialtyOption {
  id: string;
  name: string;
}

export interface EditableShift {
  id: string;
  specialtyId: string;
  moduleHours: number;
  requesterStart: string;
  requesterEnd: string;
  absenceReasonId: string | null;
  observation: string | null;
  bajoFactura: boolean;
}

interface RequestAbsenceFormProps {
  specialties: SpecialtyOption[];
  reasons: AbsenceReasonOption[];
  /** Edita esta solicitud en vez de crear una. */
  shift?: EditableShift;
  /** El coordinador carga la solicitud de otro profesional. */
  onBehalf?: boolean;
  onDone?: () => void;
}

const selectClass = (hasError: boolean): string =>
  [
    "w-full rounded-md border bg-white px-3 py-2 text-base text-slate-900 min-h-11 transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-500",
    hasError ? "border-red-500" : "border-slate-300",
  ].join(" ");

export default function RequestAbsenceForm({
  specialties,
  reasons,
  shift,
  onBehalf = false,
  onDone,
}: RequestAbsenceFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    setError,
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: shift
      ? {
          specialtyId: shift.specialtyId,
          moduleHours: shift.moduleHours,
          // Las horas se guardan y se muestran en UTC.
          requesterStart: shift.requesterStart.slice(0, 16),
          requesterEnd: shift.requesterEnd.slice(0, 16),
          // Un motivo ya desactivado obliga a elegir otro.
          absenceReasonId: visibleAbsenceReasons(reasons).some((r) => r.id === shift.absenceReasonId)
            ? (shift.absenceReasonId ?? "")
            : "",
          observation: shift.observation ?? "",
          bajoFactura: shift.bajoFactura,
        }
      : {
          requesterId: "",
          moduleHours: 12,
          absenceReasonId: "",
          observation: "",
          bajoFactura: absenceFormDefaults.bajoFactura,
        },
  });

  const selectableReasons = visibleAbsenceReasons(reasons);

  const moduleHours = useWatch({ control, name: "moduleHours" });
  const requesterStart = useWatch({ control, name: "requesterStart" });
  const absenceReasonId = useWatch({ control, name: "absenceReasonId" });
  const selectedReasonName = resolveAbsenceReasonName(reasons, absenceReasonId);
  const showObservation = isCustomReason(selectedReasonName, reasons);
  const userEditedEnd = useRef(false);
  const specialtyId = useWatch({ control, name: "specialtyId" });
  const [loaded, setLoaded] = useState<{ specialtyId: string; users: UserOptionDto[] }>();
  const professionals = loaded && loaded.specialtyId === specialtyId ? loaded.users : [];
  // Al editar no se recalcula la salida mientras no cambien entrada ni módulo.
  const initialTiming = useRef(
    shift
      ? `${shift.requesterStart.slice(0, 16)}|${shift.moduleHours}`
      : null,
  );

  useEffect(() => {
    if (!onBehalf) return;
    let active = true;
    setValue("requesterId", "");
    if (!specialtyId) return;
    listUsersBySpecialtyAction(specialtyId).then((res) => {
      if (active) setLoaded({ specialtyId, users: res.ok ? (res.data ?? []) : [] });
    });
    return () => {
      active = false;
    };
  }, [onBehalf, specialtyId, setValue]);

  useEffect(() => {
    if (!requesterStart || !moduleHours || userEditedEnd.current) return;
    if (`${requesterStart}|${moduleHours}` === initialTiming.current) return;
    initialTiming.current = null;
    const start = new Date(requesterStart);
    if (isNaN(start.getTime())) return;
    start.setHours(start.getHours() + Number(moduleHours));
    const pad = (n: number) => String(n).padStart(2, "0");
    const endStr = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}T${pad(start.getHours())}:${pad(start.getMinutes())}`;
    setValue("requesterEnd", endStr);
  }, [requesterStart, moduleHours, setValue]);

  async function onSubmit(data: FormOutput) {
    const reasonName = resolveAbsenceReasonName(reasons, data.absenceReasonId);
    const custom = isCustomReason(reasonName, reasons);
    if (custom && !data.observation?.trim()) {
      setError("observation", { message: "Ingrese una observación" });
      return;
    }

    if (onBehalf && !data.requesterId) {
      setError("requesterId", { message: "Seleccione un profesional" });
      return;
    }

    const input = {
      ...data,
      isDefault: !custom,
      observation: custom ? data.observation : null,
    };
    const result = shift
      ? await editRequestAction({ ...input, shiftId: shift.id })
      : onBehalf
        ? await requestAbsenceForAction(input)
        : await requestAbsenceAction(input);
    if (!result.ok) {
      setError("root", { message: result.error });
      toast(result.error, "error");
      return;
    }
    userEditedEnd.current = false;
    if (!shift)
      reset({
        specialtyId: "",
        requesterId: "",
        moduleHours: 12,
        absenceReasonId: "",
        observation: "",
        bajoFactura: absenceFormDefaults.bajoFactura,
      });
    router.refresh();
    toast(shift ? "Solicitud actualizada" : "Solicitud de ausencia creada", "success");
    onDone?.();
  }

  return (
    // react-hooks/refs false positive: RHF's `handleSubmit` reads its internal
    // refs at event time, not during render. The rule cannot see through the
    // library boundary. Scoped disable for this single line only.
    // eslint-disable-next-line react-hooks/refs
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label
          htmlFor="specialtyId"
          className="text-sm font-medium text-brand-800"
        >
          Especialidad
        </label>
        <select
          id="specialtyId"
          aria-invalid={errors.specialtyId ? true : undefined}
          className={selectClass(Boolean(errors.specialtyId))}
          {...register("specialtyId")}
        >
          <option value="">Seleccioná una especialidad</option>
          {specialties.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        {errors.specialtyId && (
          <p role="alert" className="mt-1 text-sm text-red-600">
            {errors.specialtyId.message}
          </p>
        )}
      </div>

      {onBehalf && (
        <div className="flex flex-col gap-1">
          <label htmlFor="requesterId" className="text-sm font-medium text-brand-800">
            Profesional ausente
          </label>
          <select
            id="requesterId"
            disabled={professionals.length === 0}
            aria-invalid={errors.requesterId ? true : undefined}
            className={selectClass(Boolean(errors.requesterId))}
            {...register("requesterId")}
          >
            <option value="">
              {specialtyId ? "Seleccioná al profesional" : "Elegí primero la especialidad"}
            </option>
            {professionals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.email})
              </option>
            ))}
          </select>
          {errors.requesterId && (
            <p role="alert" className="mt-1 text-sm text-red-600">
              {errors.requesterId.message}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label
          htmlFor="moduleHours"
          className="text-sm font-medium text-brand-800"
        >
          Módulo
        </label>
        <select
          id="moduleHours"
          aria-invalid={errors.moduleHours ? true : undefined}
          className={selectClass(Boolean(errors.moduleHours))}
          {...register("moduleHours")}
        >
          {shift && ![6, 12, 24].includes(shift.moduleHours) && (
            <option value={shift.moduleHours}>{shift.moduleHours} horas</option>
          )}
          <option value={6}>6 horas</option>
          <option value={12}>12 horas</option>
          <option value={24}>24 horas</option>
        </select>
        {errors.moduleHours && (
          <p role="alert" className="mt-1 text-sm text-red-600">
            {errors.moduleHours.message}
          </p>
        )}
      </div>

      <Input
        id="requesterStart"
        label="Entrada"
        type="datetime-local"
        error={errors.requesterStart?.message}
        {...register("requesterStart")}
      />

      <Input
        id="requesterEnd"
        label="Salida"
        type="datetime-local"
        error={errors.requesterEnd?.message}
        {...register("requesterEnd")}
        onChange={(e) => {
          userEditedEnd.current = true;
          register("requesterEnd").onChange(e);
        }}
      />

      <div className="flex flex-col gap-1">
        <label
          htmlFor="absenceReasonId"
          className="text-sm font-medium text-brand-800"
        >
          Motivo
        </label>
        <select
          id="absenceReasonId"
          aria-invalid={errors.absenceReasonId ? true : undefined}
          className={selectClass(Boolean(errors.absenceReasonId))}
          {...register("absenceReasonId")}
        >
          <option value="">Seleccioná un motivo</option>
          {selectableReasons.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        {errors.absenceReasonId && (
          <p role="alert" className="mt-1 text-sm text-red-600">
            {errors.absenceReasonId.message}
          </p>
        )}
      </div>

      {showObservation && (
        <div className="flex flex-col gap-1">
          <label
            htmlFor="observation"
            className="text-sm font-medium text-brand-800"
          >
            Observación
          </label>
          <textarea
            id="observation"
            rows={3}
            maxLength={500}
            aria-invalid={errors.observation ? true : undefined}
            className={selectClass(Boolean(errors.observation))}
            {...register("observation")}
          />
          {errors.observation && (
            <p role="alert" className="mt-1 text-sm text-red-600">
              {errors.observation.message}
            </p>
          )}
        </div>
      )}

      <label className="flex items-center gap-2 text-sm font-medium text-brand-800">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus-visible:ring-2 focus-visible:ring-brand-500"
          {...register("bajoFactura")}
        />
        Bajo factura
      </label>

      {errors.root && (
        <p role="alert" className="text-sm text-red-600">
          {errors.root.message}
        </p>
      )}
      <Button type="submit" isLoading={isSubmitting}>
        {shift ? "Guardar cambios" : onBehalf ? "Cargar solicitud" : "Solicitar ausencia"}
      </Button>
    </form>
  );
}
