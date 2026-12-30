import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentActor } from "@users/presentation/session";
import { Role } from "@users/domain/enums/Role";
import { listSpecialtiesAction } from "@specialties/presentation/actions/specialtyActions";
import { listOpenBySpecialtyAction } from "@shift-replacements/presentation/actions/shiftActions";
import { listActiveAbsenceReasonsAction } from "@absence-reasons/presentation/actions/absenceReasonActions";
import { listMySpecialtyIdsAction } from "@users/presentation/actions/userAdminActions";
import OpenShiftsList from "@shift-replacements/presentation/components/OpenShiftsList";
import RequestAbsenceButton from "@shift-replacements/presentation/components/RequestAbsenceButton";
import { filterRequestableSpecialties } from "./filterRequestableSpecialties";

export default async function WorklistPage() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");

  const [specialtiesResult, reasonsResult, mySpecialtyIdsResult] = await Promise.all([
    listSpecialtiesAction(),
    listActiveAbsenceReasonsAction(),
    listMySpecialtyIdsAction(),
  ]);

  const specialties = specialtiesResult.ok ? (specialtiesResult.data ?? []) : [];
  const reasons = reasonsResult.ok ? (reasonsResult.data ?? []) : [];
  // UI defense: only let the user pick specialties they actually cover. The
  // server-side `RequestAbsence` use case (HasSpecialty) still rejects
  // unauthorized specialty IDs, so a tampered submit can't bypass this.
  const mySpecialtyIds = mySpecialtyIdsResult.ok
    ? (mySpecialtyIdsResult.data ?? [])
    : [];
  const requestableSpecialties = filterRequestableSpecialties(
    specialties,
    mySpecialtyIds,
  );

  const openShiftsPerSpecialty = await Promise.all(
    specialties.map(async (s) => {
      const res = await listOpenBySpecialtyAction(s.id);
      return { specialty: s, shifts: res.ok ? (res.data ?? []) : [] };
    })
  );

  const allOpenShifts = openShiftsPerSpecialty.flatMap(({ specialty, shifts }) =>
    shifts.map((shift) => ({ ...shift, specialtyName: specialty.name }))
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-brand-800">
            Listado de Solicitudes
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Solicitá una ausencia o postulate a un reemplazo abierto.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <RequestAbsenceButton
            specialties={requestableSpecialties}
            reasons={reasons}
          />
          <Link href="/dashboard" className="text-sm text-link hover:underline">
            Volver al inicio
          </Link>
        </div>
      </div>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-brand-700">
          Turnos abiertos disponibles
        </h2>
        <OpenShiftsList
          initialShifts={allOpenShifts}
          specialties={specialties}
          currentUserId={actor.userId}
          requestableSpecialties={requestableSpecialties}
          reasons={reasons}
          isCoordinator={actor.role === Role.COORDINATOR}
        />
      </section>
    </div>
  );
}
