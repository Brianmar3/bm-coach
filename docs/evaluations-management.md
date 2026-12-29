# Evaluaciones — panel de gestión

Base: `origin/main` en `cd3e83409913fe80cdf0219806f02a2027ba35d2`.
Rama: `codex/evaluations-management`.
Worktree: `C:\bmcoach-local\.vercel\evaluations-management`.

## Comportamiento

- Cuatro indicadores interactivos por cliente: evaluados, sin evaluación completada, en curso y reevaluación sugerida. Los indicadores no son categorías excluyentes: un cliente puede haber completado evaluaciones y tener otra en curso. Cada indicador cuenta una vez a cada cliente.
- Se priorizan clientes activos. Se conservan filtros de servicio, estado del cliente y horario/grupo cuando corresponde a Clases; se añaden fechas inclusivas de última evaluación completada. Búsqueda por nombre y apellido, con normalización de tildes. Quitar filtros vuelve a todos los activos.
- Tarjetas compactas en móvil y tabla en escritorio. Nombre, servicio, estado, objetivo, fecha de última completada, cantidad realizada y acceso contextual. Sin horarios en las tarjetas; permanecen en la ficha y el filtro.
- Evaluados/Realizadas cuentan estados persistentes `COMPLETED` y `REASSESSMENT_RECOMMENDED`, sin inventar finalización a partir del porcentaje. Los borradores `IN_PROGRESS` no reemplazan la última fecha completada.
- Continuar evaluación reutiliza el flujo existente de creación/recuperación: el servidor devuelve el borrador existente. Historial abre directamente la pestaña de evaluaciones de la ficha. En caso de registros antiguos sin editor físico recuperable, se conserva el acceso a la ficha.
- Se mantiene el botón flotante, sin acceso duplicado en el encabezado. Espacio inferior adicional para poder desplazar las acciones por encima del botón y la navegación.

## Recordatorio persistente

Se configura dentro de filtros: «Recordatorio de reevaluación», con desactivado, 30, 60 o 90 días y botón Guardar recordatorio. Cambiar el selector no aplica el intervalo hasta guardar. Se muestra confirmación al guardar y error/reintento si falla la carga o el guardado.

Por defecto está desactivado. Cuenta días calendario desde la última evaluación completada, con el día actual argentino. Nunca evaluados y clientes con sólo borradores no generan sugerencia; fechas futuras tampoco. Las fechas de reevaluación y los estados de las fichas históricas no se modifican. Desactivado deshabilita este recordatorio calculado por intervalo, sin alterar lo mostrado dentro de las fichas existentes. No genera evaluaciones ni notificaciones.

No requiere migración: reutiliza `CoachSettingsRecord.data.evaluationReminderDays` por workspace. El endpoint autenticado `GET/PUT /api/admin/evaluaciones/preferencias` no acepta un workspace del navegador, valida origen y valores permitidos y actualiza sólo esa propiedad conservando el resto del JSON. Las transacciones serializables detectan conflictos. Un guardado general de Configuración conserva el valor actual del recordatorio para evitar sobrescribirlo desde una pantalla abierta previamente.

No se incorporan dependencias ni variables de entorno. No se cambian planes, permisos existentes, mediciones, fórmulas, gráficos, portal ni escrituras de evaluaciones. Se comprobó que el código desde `StudentWorkspace` hasta el final del componente profesional es idéntico al de la base.

## Validaciones

- 11 pruebas nuevas aprobadas:
  `node --test --experimental-strip-types tests/evaluations-management.test.ts tests/evaluations-management-integration.test.mjs`
- Casos: clientes únicos/múltiples evaluaciones, borradores y completadas, fechas 30/60/90 y cambio de año, desactivado, fechas futuras, clientes nuevos, activos/inactivos, todos los servicios, búsqueda con tildes, fechas inclusivas, persistencia, preservación de marca/planes/constancia, aislamiento entre dos workspaces, autorización, origen y entradas inválidas.
- Regresiones existentes: 43 de 44 aprobadas al ejecutar `tests/evaluation-workspace.test.ts`, `tests/evaluation-workflow.test.ts` y `tests/evaluation-read-model.test.ts`.
- Única falla preexistente: «Paso 1 calcula una edad de solo lectura y no repite el peso» espera `Completala desde el perfil del alumno`. El editor ya usa la terminología Cliente. El archivo probado, `componentes/student-evaluations.tsx`, es idéntico a `origin/main`; no se modificó el test ni el editor para corregir una aserción fuera de alcance.
- ESLint y TypeScript de los archivos intervenidos, y build local de producción Next 16.2.10/Turbopack. El auxiliar de build ignorado fija temporalmente la raíz del worktree anidado y un worker; restaura `next.config.ts`.
- Revisión visual del componente profesional real con respuestas ficticias de API: 320, 360, 390 y 430 px y escritorio, temas claro/oscuro y acentos dorado/azul. Indicadores, historial, apertura de borrador, inactivos, búsqueda vacía y guardado/recarga del recordatorio comprobados. La última acción quedó por encima del botón flotante al llegar al final del listado.

## Límites

No se conectó una base de datos de Production ni se modificaron clientes reales. La integración usa un doble de base de datos y la revisión de navegador usa respuestas ficticias; queda pendiente comprobar en un Android físico con sus barras nativas y áreas seguras reales. Las preferencias usan la configuración compartida del workspace, igual que el resto de su configuración de entrenador.

## Archivos

- `componentes/professional-evaluations-dashboard.tsx`
- `componentes/evaluations-management-panel.tsx`
- `componentes/evaluations-management-panel.module.css`
- `lib/evaluation-management.ts`
- `app/api/admin/evaluaciones/preferencias/route.ts`
- `app/api/store/[collection]/route.ts`
- `types/gestion.ts`
- `tests/evaluations-management.test.ts`
- `tests/evaluations-management-integration.test.mjs`
- `docs/evaluations-management.md`

Entrega en commit local limpio para publicación manual, sin push, despliegue ni migraciones.
