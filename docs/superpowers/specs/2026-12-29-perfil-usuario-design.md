# Perfil de usuario, edición por el coordinador y baja de cuentas

Estado: pendiente de aprobación.

## Intención

Cada usuario puede corregir los datos que cargó al registrarse. El coordinador puede corregir los de cualquiera sin su intervención, y sacar cuentas de circulación. "Olvidé mi contraseña" tiene que funcionar de punta a punta.

## Objetivos

1. **Mi perfil** (`/profile`, enlace en el encabezado, para todos los roles): editar nombre y email, y cambiar la contraseña.
2. **Editar desde Cuentas** (solo coordinador): nombre y email de cualquier usuario, activo, pendiente o dado de baja. Nunca la contraseña. Especialidades y rol siguen como están hoy.
3. **Dar de baja y reactivar** (solo coordinador).
4. **Borrar** (solo coordinador): únicamente usuarios sin historial. Con historial, se ofrece la baja.
5. **Recuperación de contraseña** funcionando.

## No objetivos

- Que el coordinador vea o cambie contraseñas ajenas.
- Borrar o anonimizar historial de guardias.
- Verificar el email nuevo por correo, auditar cambios o cerrar otras sesiones al cambiar la contraseña.

## Anti-objetivos

- Que una cuenta dada de baja siga pudiendo operar.
- Que un borrado destruya registros que usa RRHH.
- Que "olvidé mi contraseña" revele qué emails existen.

## Enfoques

| Enfoque | Qué hace | Costo |
|---|---|---|
| **A (elegido)** | Estado "dado de baja" reversible; borrado solo sin historial | Un campo nuevo |
| B | Borrado siempre, con anonimización | Más lógica, irreversible |
| Cascada | Borra usuario e historial | Pierde registros de RRHH (descartado) |

El usuario eligió A.

## Reglas

**Perfil propio**
- Nombre (mínimo 2) y email válido, igual que el registro. El email se guarda en minúsculas y debe ser único.
- Cambiar el email pide la contraseña actual (decisión propia).
- Cambiar la contraseña pide la actual, la nueva (mínimo 8) y su confirmación.

**Coordinador**
- No puede darse de baja ni borrarse a sí mismo.
- Borrar exige confirmación en pantalla.
- "Historial" significa tener solicitudes propias, coberturas o solicitudes resueltas.

**Baja**
- Campo nuevo `User.deactivatedAt` (nulo = vigente). La baja además pone `isActive = false`.
- El usuario dado de baja no puede iniciar sesión, su sesión abierta deja de valer y no recibe enlaces de recuperación. Sus enlaces pendientes se invalidan.
- No aparece en "Pendientes de activación" ni en los selectores de profesionales. En Cuentas tiene su propia lista, con "Reactivar".
- Su historial no cambia. Si tiene coberturas futuras, al darlo de baja se avisa cuántas son; no se quitan solas (decisión propia).
- Reactivar lo devuelve a activo con las especialidades que tenía. Si nunca tuvo, vuelve a pendiente.

## Correcciones de recuperación de contraseña

- El enlace apunta a `/reset-password` (hoy `/auth/reset-password`, que no existe).
- El remitente sale de la variable `EMAIL_FROM`, con el dominio verificado en Resend. Se usa en todos los correos de la app.
- El email ingresado se compara en minúsculas.
- El mínimo de 8 caracteres se valida también en el servidor.
- Un error de envío de Resend se registra en el log (hoy se ignora); la pantalla muestra el mismo mensaje genérico.

## Seguridad de la sesión (propuesta, falta tu visto bueno)

Hoy la cookie contiene el ID del usuario sin firmar. Se firma con HMAC usando `SESSION_SECRET`. Efecto: al publicar, todos tienen que volver a iniciar sesión, y hay que configurar esa variable en producción.

## Restricciones

- Se respeta la estructura actual por módulos (dominio, casos de uso, acciones, componentes).
- Next.js del proyecto: leer `node_modules/next/dist/docs/` antes de escribir código.
- Migración de Prisma sobre SQLite que solo agrega una columna.
- Permisos validados en el servidor, no solo ocultando botones.
- Textos de la interfaz en español, como el resto de la app.
- Pruebas con Vitest, primero la prueba que falla.

## Verificación

Pruebas de cada regla y, al final, recorrido en Chrome sobre la app local: perfil, edición por coordinador, baja, borrado y recuperación de contraseña con un correo real.

## A criterio de quien implementa

Nombres de casos de uso, disposición visual (reutilizando los componentes existentes) y forma de la confirmación de borrado.
