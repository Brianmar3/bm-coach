# Clientes: terminología y gestión desde baja actividad

Rama `codex/client-terminology`, desde `origin/main` actualizado (`68147ae6`). Worktree `C:\bmcoach-local\.vercel\client-terminology`.

## Gestión desde baja actividad

- Se conserva la estructura de la pantalla. La superficie de cada tarjeta enlaza a la ficha existente, con indicación discreta «Ver ficha» y foco de teclado.
- Contactar y el menú son controles separados del enlace de la tarjeta. No se anidan enlaces ni botones dentro de otro enlace.
- Menú de tres puntos: Ver ficha, Editar cliente y Dar de baja. Se usa el mismo formulario de edición y el mismo endpoint DELETE existente.
- `deactivateClient` centraliza la confirmación que utilizaba el listado de Clientes. La baja conserva todas las reglas del servidor, permisos, validaciones, transacción e historiales existentes. No se modifica el estado por falta de asistencia.
- Tras una baja confirmada por el servidor se retira la fila inmediatamente y se consulta de nuevo el Dashboard. Cancelar no hace solicitudes; un error mantiene el cliente y muestra el mensaje.
- Ficha y edición reciben un destino de regreso validado, limitado a `/asistencias?view=low-activity`, con posición de desplazamiento acotada. Se vuelve al cerrar la ficha, descartar edición confirmada o guardar correctamente, usando el mecanismo compartido de cierre de capas. Los enlaces normales y las advertencias de cambios sin guardar se conservan.
- Se reutiliza `studentServiceLabel`: Clases, Personalizado y Mixto. No cambian los valores internos.

## Unificación de textos

Se revisaron textos de entrenador, portal del cliente, Master y pantallas públicas; bienvenida, selección de perfil, acceso, registro, recuperación, invitaciones y mensajes para compartir; clases, rutinas, evaluaciones, pagos, ranking, nutrición/IA y configuración; notificaciones, correos y reportes/CSV. También la landing estática `bm-training-landing/index.html`, incluidas descripciones y textos alternativos.

La revisión distingue texto visible de contratos internos mediante análisis sintáctico y revisión de diferencias. La comparación de 114 archivos confirma que sus cambios son exclusivamente de texto. Las modificaciones funcionales están limitadas a las acciones y regreso de baja actividad y al reconocimiento compatible de palabras en comandos/etiquetas.

Se mantienen intencionalmente:

- Rutas `/alumnos`, `/api/alumnos`, `/api/asistencias/alumno`, nombres de archivos y recursos, IDs de la landing (`tab-alumno`, `panel-alumno`, `data-tab=alumno`).
- `student`, `students`, roles, enums, claves, tablas, columnas, sesiones y contratos como `author: "alumno"` de comentarios del portal. No se muestran como nueva etiqueta de perfil.
- Alias de búsqueda «alumnos» y «alumno», además de «clientes» y «cliente», para conservar comandos anteriores. Los clasificadores de textos aceptan ambas terminologías para contenidos históricos.
- Comentarios de desarrollo, mensajes de diagnóstico internos y documentación histórica ajena a la interfaz.
- Nombres, mensajes, notificaciones y snapshots ya almacenados, y correos ya enviados: no se modificaron datos existentes. Las capturas rasterizadas de marketing siguen siendo imágenes históricas; se actualizaron sus textos alternativos, sin regenerar imágenes.

No hay cambios de Prisma, migraciones, dependencias, autenticación ni criterios de pagos, asistencias, planes o baja actividad. No se modifican las invitaciones emitidas ni sus URLs.

## Validaciones

- 45 casos aprobados: 39 de baja actividad, accesos/sesiones, invitaciones, código de correo e indicadores; cinco de la página real de Clientes (incluidos regreso desde ficha y edición con guardia de cambios pendientes); uno de terminología global y contratos de la landing.
- Baja: confirmación/cancelación, respuesta 403 sin retirar la fila, endpoint existente, actualización única del listado. Contactar y menú no disparan la ficha. Se prueban servicio localizado y restauración de scroll.
- Alta/invitaciones: pruebas existentes con datos ficticios y base PGlite aislada; verificación por código, vencimiento, consumo, revocación y estados de invitación. Sin enviar correos o notificaciones reales.
- Auditoría sintáctica: rutas, identificadores y cálculos intactos en los 114 archivos de texto; revisión específica de los cinco archivos con navegación o compatibilidad de etiquetas.
- Lint ejecutado sobre los archivos intervenidos y los nuevos. Quedan incidencias preexistentes: `react-hooks/set-state-in-effect` en el formulario de edición de Clientes; advertencias `no-img-element` en Asistencias y variable `labels` sin usar en Master. El chequeo final de los nuevos helpers/componentes/pruebas no añade incidencias. No se amplió el alcance para corregirlas.
- Build de producción Next 16.2.10 y TypeScript aprobados. El primer intento simultáneo agotó la memoria de Windows; el build final se completó con un solo trabajador. Las opciones temporales locales del build no forman parte del commit.
- Revisión visual local del componente real con datos ficticios: escritorio y móvil 390/320, claro/oscuro, acento azul, menú, nombres largos y teléfono ausente. Controles independientes y navegación a ficha/edición con retorno. El transporte del fixture visual está simulado.

Pendiente: ensayo físico en Android y recorrido integral en staging con sus servicios reales. No se verificó visualmente cada una de las pantallas que solo cambian texto. No se aplicaron cambios, migraciones ni envíos en Production.

## Archivos principales

- `app/asistencias/page.tsx`, `componentes/low-activity-clients.tsx`.
- `app/alumnos/page.tsx`, `lib/client-deactivation.ts`, `lib/low-activity-navigation.ts`.
- `lib/trainer-commands.ts`, `componentes/trainer-command-palette.tsx`, `componentes/routine-management-panel.tsx`, `app/resumen-mensual/page.tsx` (etiquetas y alias compatibles).
- Textos en `app/`, `componentes/`, `lib/` y `bm-training-landing/index.html`.
- `tests/low-activity-clients.test.mjs`, `tests/client-management-ui.test.mjs`, `tests/client-terminology.test.mjs`.
- Esta guía. El detalle exacto de archivos se consulta en el único commit local mediante `git show --stat`.

Preparado para revisión y publicación manual. Sin push, merge, despliegue, migración ni modificación de Production.
