# Edición y eliminación de solicitudes, cobertura desde la lista

Aprobado por el usuario el 2026-12-30.

## Intención
Que un error en una solicitud se pueda corregir sin dejar postulantes comprometidos con datos malos,
y que el coordinador pueda cubrir las solicitudes que nadie tomó.

## Diseño
1. **Editar**: el solicitante edita sus solicitudes abiertas sin postulantes (especialidad, horarios,
   módulo, motivo, observación, bajo factura). Si aparece un postulante mientras edita, no se guarda.
2. **Eliminar**: el coordinador elimina cualquier solicitud abierta con sus postulaciones, previa
   confirmación. Irreversible. Correo a postulantes, demás coordinadores y solicitante.
   Las aprobadas no se tocan.
3. **Volver a cargar**: el usuario como siempre; el coordinador puede además cargarla a nombre de un
   profesional sin reemplazante.
4. **Cubrir**: lista de solicitudes sin postulantes con desplegable de profesionales activos de la
   especialidad (sin el solicitante) y botón "Cubrir". Cubre el turno completo, queda aprobada y avisa
   por correo a los dos. La cobertura parcial sigue en la ventana actual.
5. Vista detallada en la tarjeta (pedido agregado el 2026-12-30): solicitante, especialidad, horario,
   módulo, motivo, observación, bajo factura, quién cubre cada tramo y horas sin cubrir.

## Enfoques
El usuario eligió que ante postulantes se elimine la solicitud completa (descartados: estado
"en corrección", y corrección por el coordinador en el momento).

## Fuera de alcance
Editar solicitudes aprobadas; quitar una postulación suelta.
