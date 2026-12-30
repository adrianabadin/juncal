# Editar solicitudes
Rama feature/editar-solicitudes · entrega ask-on-risk · tests `npx vitest run`

## Specs
- S1 "que un usuario pueda editar sus solicitudes si hay un error. eso se puede hacer hasta que alguien se postule para cubrirla"
- S2 "EL CORDINADOR QUITA LA SOLICITUD COMPLETA. EL USUARIO O EL COORDINADOR DEBEN VOLVER A CARGARLA"; "notificar al postulante y al resto de cordinadores"
- S3 "QUIERO QUE EL CORDINADOR PUEDA COMPLETAR CCOMPULSIVAMENTE SOLICITUDES QUE NO TENGAN POSTULANTES ELIJIENDO DESDE UN DESPLEGABLE QUIEN CUBRE LA SOLICITUD"
- S4 "UNA VISTA DETALLADA EN GESTION DE REEMPLAZOS DONDE EL COORDINADOR PUEDA VER QUIEN SOLICITA Y COMO SE CUBRE ANTES DE CONFIRMAR. O RECHAZAR ... 2 OPCIONES QUE HAYA UN VOTON DE VER DETALLES O QUE LA INFORMACION COMPLETA ESTE EN EL CARD" (elegido: en el card)
- Diseño aprobado: docs/superpowers/specs/2026-12-30-editar-solicitudes-design.md

## Tasks
- [x] T1 casos de uso y repositorio (S1-S3, inline)
- [x] T2 correo y acciones (S1-S3, inline)
- [x] T3 pantallas (S1-S3, inline)

## Log
- L1 "quiero ahora que un usuario pueda editar sus solicitudes si hay un error. eso se puede hacer hasta que alguien se postule para cubrirla. en dicho  caso si hay un error en la solicitud y se quiere corregir hay que eliminar la postulacion (cosa que puede hacer el cordinador y notificar al postulante y al resto de cordinadores)"
- L2 (respuesta a la opción A/B/C) "EL CORDINADOR QUITA LA SOLICITUD COMPLETA. ..." (S2, S3)
- L3 2026-12-30 "APROBAR" el diseño.
- 2026-12-30 verificación: revisión independiente (4 importantes, corregidos en f348e7f), 362 pruebas, Chrome sobre base aparte: editar, postular, tarjeta detallada, eliminar, cargar a nombre de otro, cubrir desde la lista. Correo desactivado (clave inválida). Menores pendientes: ventana mínima entre lectura y borrado; CoverShiftForm pide la lista por tarjeta y muestra "no hay profesionales" si falla; sin pruebas contra Prisma.
- L4 2026-12-30 "el cordinador tambien tiene que poder editarlas" (S5: el coordinador edita cualquier solicitud abierta sin postulantes).
- Risk: item 1 (borrado de solicitudes), 2 (permisos de acciones nuevas), 3 (lectura de horas sin zona como UTC; reglas de postulación).
