"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  deactivateUserAction,
  deleteUserAction,
  reactivateUserAction,
} from "@users/presentation/actions/userAdminActions";
import { FutureCoverage } from "@users/domain/ports/UserRepository";
import Button from "@shared/presentation/ui/Button";
import Modal from "@shared/presentation/ui/Modal";

interface Props {
  userId: string;
  userName: string;
  isDeactivated?: boolean;
  redirectAfterDelete?: string;
}

const formatDateTime = (d: Date) =>
  new Date(d).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });

type Dialog = "deactivate" | "delete" | null;

export default function AccountStatusActions({ userId, userName, isDeactivated, redirectAfterDelete }: Props) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasHistory, setHasHistory] = useState(false);
  const [futureCoverages, setFutureCoverages] = useState<FutureCoverage[] | null>(null);

  function open(next: Dialog) {
    setError(null);
    setHasHistory(false);
    setDialog(next);
  }

  // Refrescar al cerrar: la tarjeta cambia de lista y se desmontaría con el aviso abierto.
  function close() {
    setDialog(null);
    if (futureCoverages !== null) {
      setFutureCoverages(null);
      router.refresh();
    }
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  const deactivate = () =>
    run(async () => {
      const result = await deactivateUserAction(userId);
      if (!result.ok) return setError(result.error);
      const pending = result.data?.futureCoverages ?? [];
      if (pending.length > 0) {
        setDialog("deactivate");
        return setFutureCoverages(pending);
      }
      setDialog(null);
      router.refresh();
    });

  const reactivate = () =>
    run(async () => {
      const result = await reactivateUserAction(userId);
      if (!result.ok) return setError(result.error);
      router.refresh();
    });

  const remove = () =>
    run(async () => {
      const result = await deleteUserAction(userId);
      if (!result.ok) {
        setHasHistory(Boolean(result.hasHistory));
        return setError(result.error);
      }
      setDialog(null);
      if (redirectAfterDelete) router.push(redirectAfterDelete);
      router.refresh();
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {isDeactivated ? (
        <Button variant="secondary" isLoading={busy && !dialog} onClick={reactivate}>Reactivar</Button>
      ) : (
        <Button variant="secondary" onClick={() => open("deactivate")}>Dar de baja</Button>
      )}
      <Button variant="danger" onClick={() => open("delete")}>Borrar</Button>
      {error && !dialog && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <Modal
        isOpen={dialog !== null}
        onClose={close}
        title={dialog === "delete" ? "Borrar usuario" : "Dar de baja"}
      >
        {futureCoverages !== null ? (
          <>
            <p className="max-w-sm text-sm">
              {userName} quedó dado de baja. Sigue asignado a {futureCoverages.length} cobertura(s) que no se
              quitan solas. Revisalas antes de confirmar esas guardias:
            </p>
            <ul className="max-h-48 max-w-sm list-disc overflow-y-auto pl-5 text-sm">
              {futureCoverages.map((c, i) => (
                <li key={i}>
                  {c.specialty}: {formatDateTime(c.start)} a {formatDateTime(c.end)}
                </li>
              ))}
            </ul>
            <Button onClick={close}>Entendido</Button>
          </>
        ) : (
          <>
            <p className="max-w-sm text-sm">
              {dialog === "delete"
                ? `¿Borrar a ${userName}? No se puede deshacer.`
                : `¿Dar de baja a ${userName}? No va a poder ingresar hasta que lo reactives.`}
            </p>
            {error && <p role="alert" className="max-w-sm text-sm text-red-600">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={close}>Cancelar</Button>
              {dialog === "delete" && !hasHistory && (
                <Button variant="danger" isLoading={busy} onClick={remove}>Borrar</Button>
              )}
              {(dialog === "deactivate" || (hasHistory && !isDeactivated)) && (
                <Button variant="danger" isLoading={busy} onClick={deactivate}>Dar de baja</Button>
              )}
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
