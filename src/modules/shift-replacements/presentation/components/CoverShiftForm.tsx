"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { coverShiftAction } from "@shift-replacements/presentation/actions/shiftActions";
import {
  listUsersBySpecialtyAction,
  UserOptionDto,
} from "@users/presentation/actions/userAdminActions";
import Button from "@shared/presentation/ui/Button";

interface CoverShiftFormProps {
  shiftId: string;
  specialtyId: string;
  requesterId: string;
}

export default function CoverShiftForm({ shiftId, specialtyId, requesterId }: CoverShiftFormProps) {
  const router = useRouter();
  const [options, setOptions] = useState<UserOptionDto[] | null>(null);
  const [applicantId, setApplicantId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listUsersBySpecialtyAction(specialtyId).then((res) => {
      if (!active) return;
      setOptions(res.ok ? (res.data ?? []).filter((u) => u.id !== requesterId) : []);
    });
    return () => {
      active = false;
    };
  }, [specialtyId, requesterId]);

  async function handleCover() {
    setLoading(true);
    setError(null);
    try {
      const result = await coverShiftAction({ shiftId, applicantId });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    } catch {
      setError("No se pudo asignar. Probá de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`cover-${shiftId}`} className="sr-only">
          Quién cubre
        </label>
        <select
          id={`cover-${shiftId}`}
          value={applicantId}
          disabled={!options?.length}
          onChange={(e) => setApplicantId(e.target.value)}
          className="min-h-11 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <option value="">
            {options === null ? "Cargando…" : options.length ? "¿Quién cubre?" : "No hay profesionales disponibles"}
          </option>
          {options?.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} ({u.email})
            </option>
          ))}
        </select>
        <Button disabled={!applicantId} isLoading={loading} onClick={handleCover}>
          Cubrir
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
