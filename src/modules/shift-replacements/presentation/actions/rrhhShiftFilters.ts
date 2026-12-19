/**
 * Pure filtering logic for the RRHH confirmed-replacements view.
 *
 * Extracted as a pure function (no Prisma, no session) so it can be unit-tested
 * without mocks and reused by the RRHH server action.
 */

export interface RrhhReplacementFilters {
  specialtyId?: string;
  bajoFactura?: boolean;
  start: string;
  end: string;
}

export interface FilterableShift {
  specialtyId: string;
  bajoFactura: boolean;
  requesterStart: Date;
}

/**
 * Argentina has no DST and is fixed at UTC-3. Filter dates are calendar days
 * ("YYYY-MM-DD") chosen by the user in that zone, so we anchor them there
 * instead of relying on the server's timezone (which differs between a dev
 * machine and a UTC container).
 */
const AR_OFFSET = "-03:00";
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function startOfDay(iso: string): number {
  return DATE_ONLY.test(iso)
    ? new Date(`${iso}T00:00:00.000${AR_OFFSET}`).getTime()
    : new Date(iso).getTime();
}

/** Last millisecond of the given calendar day. */
function endOfDay(iso: string): number {
  if (DATE_ONLY.test(iso)) {
    return new Date(`${iso}T23:59:59.999${AR_OFFSET}`).getTime();
  }
  const d = new Date(iso);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

export function filterConfirmedShiftsForRRHH<T extends FilterableShift>(
  shifts: T[],
  filters: RrhhReplacementFilters,
): T[] {
  const startMs = startOfDay(filters.start);
  const endMs = endOfDay(filters.end);

  return shifts.filter((s) => {
    const startInstant = s.requesterStart.getTime();
    if (startInstant < startMs || startInstant > endMs) return false;
    if (filters.specialtyId && s.specialtyId !== filters.specialtyId) {
      return false;
    }
    if (
      filters.bajoFactura !== undefined &&
      s.bajoFactura !== filters.bajoFactura
    ) {
      return false;
    }
    return true;
  });
}
