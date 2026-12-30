"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteRequestAction } from "@shift-replacements/presentation/actions/shiftActions";
import Button from "@shared/presentation/ui/Button";

export default function DeleteRequestButton({ shiftId }: { shiftId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setLoading(true);
    setError(null);
    try {
      const result = await deleteRequestAction({ shiftId });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    } catch {
      setError("No se pudo eliminar. Probá de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {confirming ? (
        <>
          <p className="text-xs text-slate-700">
            Se elimina la solicitud y sus postulaciones, y se avisa por correo. No se puede deshacer.
          </p>
          <div className="flex gap-2">
            <Button variant="danger" isLoading={loading} onClick={handleDelete}>
              Sí, eliminar
            </Button>
            <Button variant="secondary" disabled={loading} onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
          </div>
        </>
      ) : (
        <Button variant="secondary" onClick={() => setConfirming(true)}>
          Eliminar
        </Button>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
