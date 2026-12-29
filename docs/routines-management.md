# Panel principal de Rutinas

Base: `origin/main` en `81d6cc544eecf29ae7a0c7f963824211747ae26f`. Incluye las mejoras previas de Clientes, Pagos y objetivos semanales por servicio.

## Cambios

- Cuatro indicadores interactivos: rutinas activas, clientes sin rutina, borradores y archivadas. Dos columnas en móvil y cuatro en escritorio.
- Filtro activo identificado, opción para quitarlo y búsqueda/filtros existentes conservados. Paginación del listado se reinicia al cambiar los filtros.
- Clientes sin rutina: sólo activos Personalizado/Mixto, excluyendo bajas y suspensiones, con acceso a su ficha existente. Las rutinas futuras, borradores, archivadas o sin contenido vigente no satisfacen este indicador.
- Cantidad de rutinas diferenciada de cantidad de clientes con rutina vigente.
- Tarjetas/tabla compactas con último entrenamiento finalizado y objetivo semanal personalizado; no usan asistencias ni confirmaciones. Cada cliente tiene su progreso independiente cuando una rutina tiene varias asignaciones.
- Borradores y archivadas omiten columnas de seguimiento. Se mantienen edición, copias, asignaciones, historial, archivado, restauración, eliminación y apertura del plan.
- Se elimina el botón duplicado de creación del panel; el botón flotante existente se conserva.
- Biblioteca, Seguimiento y editor mantienen su comportamiento. Cabecera global, navegación inferior, portal, reglas de objetivos, gamificación y escrituras no modificados.

## Lectura y aislamiento

`GET /api/rutinas/resumen` obtiene el workspace de la sesión mediante `requireTrainerWorkspace`. No acepta un workspace del cliente. Usa hasta tres consultas por lotes: clientes elegibles, rutinas vigentes y sesiones finalizadas. Sin consultas por tarjeta.

Reutiliza `activePortalRoutineWhere` y `personalizedWeeklyGoal`, con fechas del calendario argentino. Selecciona la rutina vigente más recientemente actualizada por cliente, como el portal. El resumen se refresca al cambiar los registros del panel, volver a Rutinas o recuperar el foco. Las solicitudes anteriores se cancelan; las respuestas obsoletas no se aplican. Los datos desconocidos/cargas fallidas no se presentan como un objetivo de cero. Existe reintento.

La respuesta y las escrituras del API de rutinas existente permanecen intactas. Sin nuevas dependencias, variables de entorno ni migraciones.

## Validaciones

- 31 pruebas focalizadas aprobadas:
  `node --test --experimental-strip-types tests/routine-management-overview.test.ts tests/routine-management-overview-integration.test.mjs tests/service-weekly-goals.test.ts tests/routine-creation.test.ts tests/routine-follow-up-metrics.test.ts`
- 1 regresión de navegación actualizada y aprobada:
  `node --test --experimental-strip-types --test-name-pattern="Rutinas expone navegación visible" tests/routine-trainer-view.test.ts`
- Casos: contadores, búsqueda/filtros, asignaciones múltiples, Personalizado/Mixto/Clases, bajas/suspensiones, ausencia de rutina, días distintos finalizados, sesiones iniciadas/repetidas/futuras/de otra rutina, lunes y cambio de año, carga/vacío, autenticación y filtros de aislamiento en consultas, acciones conservadas y representación de Biblioteca sin cambios.
- TypeScript y ESLint de los archivos intervenidos.
- Build de producción local con Next 16.2.10/Turbopack. En este worktree anidado se fija temporalmente su raíz y un worker mediante un auxiliar ignorado; `next.config.ts` se restaura y no forma parte del cambio.
- Revisión visual local de componentes reales con datos ficticios: 320×740, 390×844, escritorio de 1265 px y 1440×900; claro/oscuro, acentos dorado/azul, los cuatro filtros, menú de acciones y búsqueda vacía. Se comprobó el callback de edición con un receptor ficticio, sin escrituras.

## Limitaciones conocidas

No se probó una sesión autenticada completa contra una base de datos ni en un Android físico. La revisión local usa componentes reales con fixtures, y las pruebas de integración sustituyen el cliente de base de datos por un doble controlado. No se accedió ni modificó Production.

La revisión adicional de regresiones antiguas detectó 11 fallos preexistentes de aserciones de texto/estructura en `routine-trainer-view.test.ts` y `routine-follow-up-dashboard.test.ts`. Se reprodujeron también contra los archivos originales de `HEAD` (`origin/main`), sin estas modificaciones. Incluyen terminología Alumnos/Clientes, disposición anterior de Biblioteca/Seguimiento y acciones ya cambiadas en la base. No se corrigieron elementos fuera de este alcance. La única aserción afectada por esta tarea (navegación de estados) se adaptó a los cuatro indicadores y pasa. Los logs y auxiliares quedan ignorados en `.vercel/`.

Estado de entrega: commit local para publicación manual. Sin push, despliegue, migración ni cambios de configuración de producción.

## Archivos de esta entrega

- `app/rutinas/page.tsx`
- `app/api/rutinas/resumen/route.ts`
- `componentes/routine-management-panel.tsx`
- `componentes/routine-management-overview.tsx`
- `componentes/routine-management-overview.module.css`
- `lib/routine-management-overview.ts`
- `lib/routine-management-overview-data.ts`
- `tests/routine-management-overview.test.ts`
- `tests/routine-management-overview-integration.test.mjs`
- `tests/routine-trainer-view.test.ts`
- `docs/routines-management.md`
