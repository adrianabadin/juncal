# Perfil de usuario y baja de cuentas
Branch `feature/perfil-usuario` · strategy single-pr · tests `npm test` (Vitest). Forecast ~900 lines.
Spec: docs/superpowers/specs/2026-12-29-perfil-usuario-design.md · Plan: docs/superpowers/plans/2026-12-29-perfil-usuario.md

## Specs
S1..S5 = objetivos 1-5 del spec (perfil, edición por coordinador, baja/reactivación, borrado, recuperación). S6 = cookie firmada.

## Tasks
- [x] T1 modelo y repositorio (S3,S4) inline
- [x] T2 sesión firmada (S6,S3) inline
- [x] T3 mi perfil (S1) inline
- [x] T4 edición coordinador (S2) inline
- [x] T5 baja/reactivar/borrar (S3,S4) inline
- [x] T6 recuperación y remitente (S5) inline
- [x] T7 verificación en Chrome (S1-S6) inline

## Log
L1 (2026-12-29): "quiero agregar 1 feature a este proyecto. quiero que el usuario pueda editar su perfil para modificar todos los datos que ingreso al registrar el usuario. y quiero tambien que los coordinadores puedan editar el perfil de los usuarios compulivamente"
L2: "la idea es que se puedan editar todos los datos desde el cordinador excepto la contraseña. y el cordinador puede borrar los usuarios o inactivarlos. y el cambio de contrasela debe estar tanto en lla pantalla de edicion del perfil como en el login como olvide mi contraseña"
L3: "si usa el A y arregla lo que esta roto del login. usa chrome para verificar pero ya verifique un dominio deberias poder usarlo en resend"
L4: "aprobado" · "nativo"
L5: "definilas vos usando ssh con hive-claude decime de donde saco esas claves y armame un .env con esas keys para que yo te complete y vos las pases al servidor"
L6: revisión independiente: 4 importantes corregidos (guardias con dados de baja, lista de coberturas, SESSION_SECRET, correos).
