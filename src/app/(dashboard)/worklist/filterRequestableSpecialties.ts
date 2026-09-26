/**
 * Pure helper for the "Nueva solicitud" specialty selector.
 *
 * Given the full list of specialties and the IDs the current actor actually
 * covers, returns only the specialties the actor is allowed to request an
 * absence for. The original order of `specialties` is preserved.
 *
 * This is the UI half of a defense-in-depth strategy: the server-side
 * `RequestAbsence` use case (HasSpecialty) still rejects unauthorized
 * specialty IDs, so a tampered submit cannot bypass authorization. The browse
 * list (open shifts) is conceptually separate and is intentionally NOT
 * filtered through this helper.
 */
export interface SpecialtyLike {
  id: string;
}

export function filterRequestableSpecialties<T extends SpecialtyLike>(
  specialties: readonly T[],
  ownedIds: Iterable<string>,
): T[] {
  const owned = ownedIds instanceof Set ? ownedIds : new Set(ownedIds);
  return specialties.filter((s) => owned.has(s.id));
}
