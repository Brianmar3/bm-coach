# Panel de Clientes

Rama: `codex/client-management`, basada en `origin/main` actualizado (`93009036`). Worktree: `C:\bmcoach-local\.vercel\client-management`.

## Cambios

- Título Clientes sin subtítulo, navegación móvil/escritorio y textos de la gestión, carga rápida, invitaciones y acciones masivas. Se mantienen `/alumnos`, identificadores, modelos y tablas.
- Total, activos, inactivos y nuevos del mes: indicadores independientes de los filtros. En móvil, cuadrícula 2 × 2. Cada indicador limpia los filtros anteriores y muestra su grupo.
- Buscador y botón de filtros originales en una sola fila; se conservan búsqueda, plan, estado, servicio, selección y acciones masivas. El nuevo filtro de seguimiento usa ese mismo panel. Se muestra un resumen de los filtros activos con acción para limpiarlos.
- Próximos vencimientos y baja actividad con accesos al listado correspondiente. Se conserva búsqueda/filtros/scroll en el historial y se incluye seguimiento en el regreso desde asistencia.
- Ajustes de jerarquía, contraste, nombres largos, plan, vencimiento y botones en las tarjetas; se mantiene la tabla de escritorio. Reactivar abre el procedimiento existente de edición; no cambia por sí solo el estado del cliente.
- Se reutiliza el mismo botón flotante, sin cambios en su componente, posición ni diseño y sin agregar un botón de alta en el encabezado.

## Datos y reglas

- Total y porcentajes utilizan toda la lista autorizada del espacio. Activos significa estado `activo`, inactivos significa `inactivo`; un registro `suspendido` conserva su estado y se incluye en total, sin reclasificarlo automáticamente. Los porcentajes, por ello, pueden no sumar 100% si hay suspendidos.
- Nuevos utiliza `StudentRecord.createdAt` en el mes de Argentina; no confunde fecha de registro con fecha de inicio del plan ni una reactivación con un alta nueva.
- Endpoint GET `/api/admin/client-followup` autenticado mediante `requireTrainerWorkspace`, sin identificador de espacio aceptado del cliente, con `private, no-store`. Solo lecturas: cuatro consultas agrupadas, sin consultas por fila ni efectos sobre usuarios.
- Vencimientos reutiliza `paymentAccountStatus` y `dashboardPaymentAttention`: próximos 3 días, clientes activos, deuda/pagos según las reglas vigentes, sin duplicados.
- Baja actividad reutiliza `lowActivityStudentIds`: cliente activo con asignación de clases activa establecida hace al menos siete días, sin presencia real en la ventana actual de siete fechas. Excluye servicio exclusivamente personalizado; contempla clases y mixtos. Consulta los dos registros existentes de presencia real; nunca usa confirmaciones.
- Los indicadores se actualizan al cargar, después de altas/bajas/ediciones/cambios masivos y al recuperar el foco. Los totales de cartera reflejan el listado cargado; altas externas requieren recargar la lista, como antes. Errores de seguimiento muestran reintento y no un cero falso.
- Sin migración, dependencias nuevas, variables de entorno, tareas, notificaciones ni cambios en permisos, portal del alumno o Master.

## Validación

- 22 pruebas focalizadas aprobadas (reglas de Clientes, endpoint y Dashboard). Las pruebas de interfaz ejecutan la página real con transporte y componentes secundarios simulados: búsqueda por nombre/apellido/teléfono, plan y servicio, filtros por indicadores, limpieza, regreso por historial, totales estables y actualización mediante los callbacks existentes de altas, bajas y reactivación masiva.
- Pruebas del servidor con repositorio simulado: aislamiento entre dos espacios, autenticación, error seguro, caché privada, consultas acotadas, registros duplicados, importes/deudas/pagos y criterios reales de asistencia. Mes en horario argentino y estado suspendido cubiertos.
- Lint estricto de todos los componentes auxiliares, servidor, navegación, textos y pruebas nuevos/modificados: aprobado. La página conserva un error previo `react-hooks/set-state-in-effect` en `StudentEditForm` (selección de sección al mostrar un error); se reprodujo contra la versión base sin cambios. Excluyendo únicamente esa regla para la página, lint aprobado. No se modificó el formulario para resolver una incidencia ajena al alcance.
- TypeScript del código de aplicación aprobado. Build de producción estándar de Next 16.2.10 aprobado; configuración local de raíz temporal restaurada y excluida del commit.
- Una ejecución adicional de `payments-dashboard.test.ts` falla por una comprobación antigua que espera un encabezado anterior de Pagos. `app/pagos/page.tsx` no fue modificado. Las pruebas financieras reutilizadas de `dashboard-read-model.test.ts` pasan.
- Revisión visual local de la página real con datos ficticios: móvil 320/390 y escritorio, claro/oscuro y acento azul; búsqueda/filtros en una fila, accesos de seguimiento, nombres largos, datos ausentes, contraste y acciones completas en pantallas estrechas. Tabla conserva su desplazamiento interno en anchos intermedios, sin desbordamiento horizontal del documento.

Pendiente: comprobación física en Android y ensayo integral de staging con datos ficticios antes de publicar. No se conectó a Production ni se modificaron clientes reales. El directorio principal y los trabajos pendientes permanecen separados.

## Archivos

- `app/alumnos/page.tsx`, `app/alumnos/students-visual.module.css`
- `app/api/admin/client-followup/route.ts`
- `componentes/client-indicators.tsx`, `componentes/client-indicators.module.css`, `componentes/use-client-followup.ts`
- `lib/client-management.ts`, `lib/client-followup-server.ts`
- `componentes/sidebar.tsx`, `componentes/quick-student-enrollment.tsx`, `componentes/student-invitations.tsx`, `componentes/student-bulk-plan.tsx`, `componentes/student-access-controls.tsx`, `componentes/student-account-deletion-requests.tsx`
- `tests/client-management.test.mjs`, `tests/client-management-ui.test.mjs`
- Esta guía.

Sin push, merge, despliegue ni cambios de Production. Preparado para revisión y publicación manual.
