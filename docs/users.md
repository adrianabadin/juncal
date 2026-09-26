# Usuarios y roles

## Bootstrap: primer usuario = administrador

La base de datos se entrega **sin usuarios**. El primer usuario que se registra
(`/register`) recibe automáticamente el rol `COORDINATOR` y queda activo
(fallback de `RegisterUser`): es la cuenta administradora inicial.

Todos los registros posteriores quedan como `BASE_PROFESSIONAL` e inactivos,
hasta que un coordinador los active desde `/users` y les asigne especialidades.

## Roles

| Rol | Permisos |
| --- | --- |
| `COORDINATOR` | Activa cuentas, asigna especialidades, administra especialidades y motivos de ausencia, resuelve reemplazos |
| `BASE_PROFESSIONAL` | Solicita ausencias, se postula a reemplazos, ve su worklist |
| `RRHH` | Solo lectura del tablero `/rrhh` y exportes; nunca muta reemplazos |

Solo un coordinador puede cambiar roles (`ChangeUserRole`).

## Seed de desarrollo (opcional)

`prisma/seed.ts` (`npm run db:seed`) existe únicamente como ayuda para entornos
de desarrollo locales: crea usuarios demo, especialidades de ejemplo y
reemplazos de prueba. **No se usa en producción** — el deploy solo corre
`prisma migrate deploy` (ver `Dockerfile`).

## Notas

- La migración `20260625212841_absence_motivo_adjust` deja como mínimo los
  motivos de ausencia por defecto `Cambio de guardia` y `Congresos`.
- El tablero RRHH es de solo lectura: filtra, inspecciona y exporta, pero nunca
  aprueba, rechaza ni modifica reemplazos.
