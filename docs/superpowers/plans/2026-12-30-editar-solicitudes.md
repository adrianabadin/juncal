# Editar solicitudes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** editar/eliminar solicitudes y cubrirlas desde la lista.
**Spec:** docs/superpowers/specs/2026-12-30-editar-solicitudes-design.md
**Tech:** Next.js 16, Prisma 7 (SQLite), Zod 4, Vitest. TDD con `npx vitest run`.

## Global Constraints
- Textos de interfaz en español rioplatense. Sin migraciones de esquema.
- Las horas se muestran en UTC (`worklistFormat`); el servidor corre en UTC.

## Review Focus
- Postulación que entra entre la lectura y la escritura al editar o eliminar.
- Editar un turno "hueco" (módulo distinto de 6/12/24).
- Fallo del correo: la operación no debe fallar.
- Cubrir con alguien sin la especialidad, inactivo o ya ocupado.
- Acciones de coordinador invocadas por otro rol.

### Task 1: Casos de uso y repositorio
- Puerto: `updateOpenUnclaimed(id, data: EditShiftData): Promise<ShiftReplacement|null>`,
  `deleteOpen(id): Promise<ShiftCoverage[]|null>` (InMemory y Prisma).
- `EditRequest`, `DeleteRequest`, `RequestAbsenceForUser`, `CoverUnclaimedShift`,
  `deletionRecipients(requesterId, applicantIds, coordinatorIds, actorId): string[]`.
- Tests: `RequestManagement.test.ts`.

### Task 2: Correo y acciones
- `sendRequestDeletedEmail(to, name, requesterName, specialty, date, start, end)` con HTML escapado.
- `editRequestAction`, `deleteRequestAction`, `requestAbsenceForAction`, `coverShiftAction`;
  `ShiftDto.coverageCount` en las listas abiertas; `listOpenShiftsWithCoveragesAction`.

### Task 3: Pantallas
- `RequestAbsenceForm` con modos crear / editar / a nombre de otro.
- Listado: botón "Editar". Coordinador: "Solicitudes sin postulantes", "Eliminar", nombres de postulantes,
  "Cargar solicitud".
