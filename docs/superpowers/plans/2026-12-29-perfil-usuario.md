# Perfil de usuario y baja de cuentas — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada usuario edita su perfil y contraseña; el coordinador edita, da de baja, reactiva y borra usuarios; la recuperación de contraseña funciona.

**Architecture:** Se extiende el módulo `users` existente (dominio → caso de uso → server action → componente). La baja es un campo `deactivatedAt`. La cookie de sesión pasa a estar firmada.

**Tech Stack:** Next.js 16.2.9, React 19, Prisma 7 (SQLite), Zod 4, react-hook-form, argon2, Resend, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-29-perfil-usuario-design.md`

## Global Constraints

- Leer `node_modules/next/dist/docs/` antes de escribir código Next.
- Textos de interfaz en español rioplatense, como el resto de la app.
- Permisos validados en el servidor, no solo ocultando botones.
- El coordinador nunca ve ni cambia contraseñas ajenas.
- Nombre mínimo 2; contraseña mínimo 8 ("Mínimo 8 caracteres"); email en minúsculas y único.
- Rutas nuevas: `/profile`, `/users/[id]`.
- Variables nuevas: `EMAIL_FROM`, `SESSION_SECRET`.
- TDD: ver fallar la prueba antes de implementar.
- Rama `feature/perfil-usuario`. No incluir en commits `.graphifyignore`, `package.json`, `.next.bak/` ni `prisma/clean.ts` (cambios previos ajenos).
- Antes del primer cambio de código: crear `odd/tasks/perfil-usuario.md` y su copia en Engram.

## Review Focus

1. Email ya usado escrito con otra capitalización → "El email ya está registrado", sin error 500 (Task 3).
2. Enlace de recuperación pendiente tras cambiar el email o dar de baja → inválido (Tasks 3 y 5).
3. Pantalla vieja que activa a un usuario dado de baja → se rechaza (Task 5).
4. Cookie vieja sin firma, o `SESSION_SECRET` ausente → vuelve al login, sin romper la página (Task 2).
5. Borrar a alguien que solo resolvió solicitudes → se rechaza; la relación opcional se anularía en silencio (Task 5).

## Archivos

Bajo `src/modules/users/` salvo indicación.

- Modificar: `prisma/schema.prisma`, `domain/entities/User.ts`, `domain/ports/UserRepository.ts`, `domain/schemas/user.schema.ts`, `infrastructure/{mappers/UserMapper,persistence/PrismaUserRepository,persistence/InMemoryUserRepository}.ts`, `presentation/session.ts`, `presentation/actions/{authActions,userAdminActions}.ts`
- Crear: `presentation/sessionToken.ts`, `application/use-cases/{UpdateProfile,DeactivateUser,ReactivateUser,DeleteUser}.ts`, `presentation/components/{ProfileForm,ChangePasswordForm,AccountStatusActions}.tsx`, `src/app/(dashboard)/profile/page.tsx`, `src/app/(dashboard)/users/[id]/page.tsx`

---

### Task 1: Modelo y repositorio

**Files:** esquema, migración `prisma/migrations/*_add_user_deactivated_at/`, entidad, puerto, mapper, ambos repositorios. Test: `domain/entities/User.test.ts`, `infrastructure/persistence/PrismaUserRepository.test.ts` (seguir su estilo actual).

**Interfaces — Produces:**
- `User.deactivatedAt: Date | null`, `User.isDeactivated: boolean`
- `UserRepository`:
  - `updateProfile(userId: string, data: { name: string; email: string }): Promise<User>`
  - `deactivate(userId: string, at: Date): Promise<User>` (pone `isActive=false`)
  - `reactivate(userId: string, isActive: boolean): Promise<User>` (pone `deactivatedAt=null`)
  - `delete(userId: string): Promise<void>`
  - `hasHistory(userId: string): Promise<boolean>` (solicitudes propias, coberturas o resueltas)
  - `countFutureCoverages(userId: string, now: Date): Promise<number>` (`start > now`)
  - `listDeactivated(): Promise<User[]>` (orden por nombre)
  - `invalidatePasswordResetTokens(userId: string): Promise<void>` (marca `used`)
- `listInactive()` excluye dados de baja.
- `InMemoryUserRepository.seedHistory(userId: string, data: { hasHistory?: boolean; futureCoverages?: number }): void`; los tokens se guardan en memoria de verdad (hoy son no-op).

- [ ] Prueba `listInactive no incluye dados de baja`: crear `a` y `b` inactivos, `deactivate(b)`; `listInactive()` devuelve solo `a`; `listDeactivated()` solo `b`. Más una prueba Prisma de que `hasHistory` es `true` con solo `resolvedById`.
- [ ] Correr `npx vitest run src/modules/users` → FAIL.
- [ ] Agregar `deactivatedAt DateTime?`, correr `npx prisma migrate dev --name add_user_deactivated_at` (la migración debe ser solo `ADD COLUMN`; antes, copiar `dev.db` como respaldo) e implementar.
- [ ] Correr de nuevo → PASS. Commit `feat(users): add deactivation state and profile repository methods`.

### Task 2: Sesión firmada y bloqueo de cuentas dadas de baja

**Files:** crear `presentation/sessionToken.ts` (+ `.test.ts`); modificar `presentation/session.ts`, `application/use-cases/AuthenticateUser.ts`, `ForgotPassword.ts`, `docker-compose.yml`, `.env`.

**Interfaces — Produces:**
- `signSession(userId: string, secret: string, expiresAt: number): string` → `userId.expiresAt.hmacSha256`
- `verifySession(value: string, secret: string, now: number): string | null` (comparación en tiempo constante)

El vencimiento dentro del token (8 h, igual que la cookie) es decisión de este plan.

- [ ] Pruebas: firma válida devuelve `u1`; `"u1"` sin firma → `null`; userId alterado → `null`; vencido → `null`; secreto vacío → `null`. `AuthenticateUser` con usuario dado de baja y contraseña correcta → código `INVALID_CREDENTIALS`. `ForgotPassword` con usuario dado de baja → `{ token: "" }` y no crea token. `ForgotPassword("ANA@x.com")` encuentra `ana@x.com`.
- [ ] Correr → FAIL.
- [ ] Implementar. `getCurrentActor` devuelve `null` si falta el secreto, la firma no valida o el usuario está dado de baja. `createSession` lanza error claro si falta `SESSION_SECRET`.
- [ ] Generar un `SESSION_SECRET` aleatorio en `.env` sin mostrarlo. En `docker-compose.yml` pasar `SESSION_SECRET`, `EMAIL_FROM`, `RESEND_API_KEY`, `NEXT_PUBLIC_APP_URL` y `CRON_SECRET` como `"${VAR}"` (hoy ninguna llega al contenedor).
- [ ] Correr `npm test` → PASS. Commit `feat(auth): sign session cookie and block deactivated accounts`.

### Task 3: Mi perfil

**Files:** `UpdateProfile.ts` (+ test), esquemas, `authActions.ts`, `ProfileForm.tsx`, `ChangePasswordForm.tsx`, `app/(dashboard)/profile/page.tsx`, `src/shared/presentation/ui/AppHeader.tsx`.

**Interfaces — Produces:**
- `updateProfileSchema = { name: min 2, email, currentPassword?: string }`
- `changePasswordSchema = { currentPassword: min 1, newPassword: min 8, confirm }` con "Las contraseñas no coinciden"
- `new UpdateProfile(repo, verify: (hash, plain) => Promise<boolean>).execute({ actorId: string, actorIsCoordinator: boolean, userId: string, name: string, email: string, currentPassword?: string }): Promise<Result<User, DomainError>>`
- Códigos: `FORBIDDEN` (ajeno sin ser coordinador), `USER_NOT_FOUND`, `EMAIL_TAKEN` ("El email ya está registrado"), `PASSWORD_REQUIRED`, `INVALID_PASSWORD` ("La contraseña actual es incorrecta")
- `updateMyProfileAction(input: unknown): Promise<ActionResult>`; `changePasswordAction(input: unknown)` (cambia de dos argumentos a un objeto validado)
- `<ProfileForm initial={{ name, email }} requirePasswordForEmail onSubmit={(data) => Promise<ActionResult>} />`

- [ ] Pruebas: cambia solo nombre sin contraseña → ok; cambia email propio sin contraseña → `PASSWORD_REQUIRED`; con contraseña mala → `INVALID_PASSWORD`; `"ANA@x.com"` ya usado por otro → `EMAIL_TAKEN`; mismo email propio en mayúsculas → ok sin pedir contraseña; cambio de email invalida tokens pendientes; profesional editando a otro → `FORBIDDEN`; coordinador editando a otro cambia email sin contraseña; dado de baja editado por coordinador → ok y sigue dado de baja. `changePasswordSchema` rechaza 7 caracteres.
- [ ] Correr → FAIL. Implementar (el repositorio Prisma traduce la violación de unicidad `P2002` a `EMAIL_TAKEN`). → PASS.
- [ ] Página y formularios. En el encabezado, el bloque nombre/rol pasa a ser enlace a `/profile`, visible también en móvil.
- [ ] `npm test` y `npx tsc --noEmit` → sin errores nuevos. Commit `feat(users): profile page with password change`.

### Task 4: Edición por el coordinador

**Files:** `userAdminActions.ts` (+ test), `app/(dashboard)/users/[id]/page.tsx`, `users/page.tsx`.

**Interfaces — Consumes:** `UpdateProfile`, `ProfileForm`. **Produces:** `adminUpdateProfileAction(input: unknown /* {userId,name,email} */): Promise<ActionResult>`; `getUserForEditAction(userId: unknown): Promise<ActionResult<{ id; name; email; isActive; isDeactivated }>>`.

- [ ] Pruebas (mockear `getCurrentActor` y el repositorio como en `userAdminActions.listMySpecialtyIds.test.ts`): ambas acciones devuelven "Acceso denegado" para no coordinadores.
- [ ] FAIL → implementar → PASS.
- [ ] Página sin campos de contraseña y botón "Editar" en pendientes y activos de Cuentas. No coordinador → `/dashboard`.
- [ ] Commit `feat(users): coordinator can edit any profile`.

### Task 5: Baja, reactivación y borrado

**Files:** `DeactivateUser.ts`, `ReactivateUser.ts`, `DeleteUser.ts` (+ tests), `ActivateUserWithSpecialties.ts`, `userAdminActions.ts`, `AccountStatusActions.tsx`, `users/page.tsx`, `users/[id]/page.tsx`.

**Interfaces — Produces:**
- Todos reciben `{ actorId: string, actorIsCoordinator: boolean, userId: string }`
- `DeactivateUser.execute(cmd & { now: Date }): Promise<Result<{ futureCoverages: number }, DomainError>>`
- `ReactivateUser.execute(cmd): Promise<Result<User, DomainError>>` — activo si tiene especialidades o es `COORDINATOR`/`RRHH`; si no, pendiente
- `DeleteUser.execute(cmd): Promise<Result<void, DomainError>>`
- Códigos: `FORBIDDEN`, `USER_NOT_FOUND`, `CANNOT_REMOVE_SELF` ("No podés darte de baja ni borrarte a vos mismo"), `HAS_HISTORY` ("El usuario tiene historial: dalo de baja en lugar de borrarlo"), `USER_DEACTIVATED`
- Acciones `deactivateUserAction`, `reactivateUserAction`, `deleteUserAction`, `listDeactivatedUsersAction`

La excepción de `COORDINATOR`/`RRHH` al reactivar es decisión de este plan: el primer coordinador no tiene especialidades y quedaría trabado.

- [ ] Pruebas: cada caso de uso rechaza no coordinador y (baja, borrado) a uno mismo; baja deja `isActive=false`, devuelve `futureCoverages=2` e invalida tokens; reactivar con especialidades → activo y las conserva; sin ellas → pendiente; borrar con historial → `HAS_HISTORY` y el usuario sigue; sin historial → desaparece; `ActivateUserWithSpecialties` sobre dado de baja → `USER_DEACTIVATED`.
- [ ] FAIL → implementar → PASS.
- [ ] UI: botones "Dar de baja", "Reactivar" y "Borrar" (confirmación con `Modal`), sección "Dados de baja", aviso "Tiene N coberturas futuras asignadas". Si el borrado devuelve `HAS_HISTORY`, el mismo modal ofrece "Dar de baja".
- [ ] `npm test`, `npx tsc --noEmit`. Commit `feat(users): deactivate, reactivate and delete accounts`.

### Task 6: Recuperación de contraseña y remitente

**Files:** `src/modules/emails/sendEmail.ts` (+ `sendEmail.test.ts`), crear `src/modules/emails/resetUrl.ts`, `authActions.ts`, `ResetPassword.ts` (+ test).

**Interfaces — Produces:** `buildResetUrl(baseUrl: string, token: string): string`.

- [ ] Pruebas: `buildResetUrl("https://x.com/", "t") === "https://x.com/reset-password?token=t"`; los cuatro envíos usan `process.env.EMAIL_FROM`; si Resend devuelve `{ data: null, error }` se llama `console.error` y no lanza; `ResetPassword` con 7 caracteres → `WEAK_PASSWORD` "Mínimo 8 caracteres".
- [ ] FAIL → implementar. Sin `EMAIL_FROM` se mantiene `Sanatorio Juncal <onboarding@resend.dev>`. `forgotPasswordAction` responde igual exista o no el email, aun si falla el envío. La URL base se lee en tiempo de ejecución (verificar en la doc de Next cómo evitar que `NEXT_PUBLIC_*` se fije al compilar). → PASS.
- [ ] Commit `fix(auth): make password recovery work end to end`.

### Task 7: Verificación en Chrome

- [ ] Requiere el remitente del dominio verificado en `EMAIL_FROM` (`.env`).
- [ ] `npm test` y `npm run build` → sin errores.
- [ ] Con `npm run dev` sobre una copia de `dev.db` y usuarios de prueba: perfil, cambio de contraseña, edición por coordinador, baja (la sesión abierta cae), reactivación, borrado con y sin historial.
- [ ] Recuperación con un correo real, a una casilla que indique el usuario.
