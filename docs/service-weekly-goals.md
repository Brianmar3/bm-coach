# Servicios, objetivo semanal y constancia

Trabajo aislado desde origin/main d1e14e6e. Rama codex/service-weekly-goals. No requiere migraciones ni dependencias nuevas.

## Causas y correcciones

El buscador para agregar una asistencia excepcional filtraba solo por estado activo, y el guardado no validaba la modalidad. La elegibilidad ahora se comparte entre buscadores, horarios, ocurrencias y servidor: Clases y Mixto activos pueden registrar nuevas asistencias; Personalizado, inactivos y suspendidos quedan excluidos. El portal también revalida el servicio al confirmar. Las correcciones manuales de una asistencia histórica existente siguen disponibles y no se borran registros al cambiar de servicio.

El objetivo deportivo usaba la frecuencia del contrato para todas las modalidades. Personalizado ahora toma la cantidad de días con contenido de la rutina activa asignada, con fecha de inicio vigente, del mismo workspace. Una rutina de tres días tiene objetivo 3 aunque el plan comercial diga 2. Se reutiliza la consulta del portal, incluyendo rutinas basadas en bloques.

El progreso personalizado consulta WorkoutSession con estado COMPLETED y fechas de la semana actual, de lunes a domingo en la zona Argentina que ya utiliza la aplicación. Deduplica por rutina y día de planificación dentro de la semana. No cuenta sesiones iniciadas, ejercicios, series, pesos, repeticiones ni guardados repetidos. La consulta recalcula el progreso al eliminar una sesión o cambiar su estado mediante mecanismos existentes, sin alterar registros históricos. Las sesiones finalizadas mantienen las restricciones de edición existentes; no se agregó un mecanismo para reabrirlas.

Clases conserva el objetivo contractual y cuenta únicamente presencias reales, sin confirmaciones. Mixto muestra ambos progresos por separado dentro de la tarjeta existente. Sin una planificación válida se muestra información dentro de esa misma tarjeta, sin inventar una frecuencia. Se conserva el refresco existente al volver al Inicio, al recuperar foco, por eventos y durante la permanencia en Inicio; el merge admite el nuevo progreso personalizado y estados informativos, incluso cuando el progreso disminuye.

## Bonus y alcance de gamificación

La política deportiva mantiene un único bonus de 5 puntos por cliente y semana, su clave sports:weekly y la exclusión mutua del ledger. Para Personalizado se alcanza al completar el objetivo de la rutina, en vez de la frecuencia comercial. Guardar o recalcular repetidamente reutiliza la misma transacción; una corrección de la semana actual puede invalidarla y reactivarla sin duplicar filas ni avisos. Se mantiene el bloqueo transaccional existente. Los bonus personalizados de semanas cerradas se conservan y no se reconstruyen con la rutina actual.

Mixto conserva su regla previa de una recompensa semanal por días de actividad combinada y deduplicada según el objetivo contractual: los dos progresos visibles no generan dos bonus. En la política anterior a la deportiva no se habilitan nuevos puntos competitivos para Personalizado: su objetivo es informativo y no anuncia recompensas que esa política no otorga. No se cambió la configuración de la política, las reglas generales de puntos, ranking, avatares ni logros.

Hallazgo adicional fuera de esta corrección: los logros genéricos de racha/completitud de semanas conservan su cálculo histórico con frecuencia comercial y días únicos. No se migran ni reinterpretan esos hitos al cambiar el objetivo personalizado; una unificación histórica de esos logros requeriría un trabajo separado.

## Panel del entrenador y conservación

Los indicadores actuales y denominadores de clases, confirmaciones, asignaciones y avisos de baja actividad de clases consideran las modalidades elegibles. Se usa serviceType persistido en la columna del cliente en vez de depender exclusivamente de una copia del JSON. La vista semanal deja de inferir oportunidades de clase para Personalizado, conservando la evidencia histórica explícita.

Constancia consulta asistencias para Clases y sesiones finalizadas para Personalizado. Mixto mantiene ambos historiales separados y usa el estado que necesita mayor atención sin sumar dos veces al mismo cliente. Se conservan umbrales, semanas cerradas y límites de un aviso semanal. Una planificación nueva, modificada, sin membresía histórica estable o con cambios de estado deja esa semana sin evaluar. No se inventan objetivos históricos ni se modifica el estado del cliente automáticamente.

El piloto conserva la lista de workspaces autorizados y el interruptor global de envíos. No se modificaron variables de entorno, no se enviaron notificaciones reales y no se accedió a Production. Pagos, vencimientos, planes comerciales, rutinas asignadas y accesos no se modifican por esta corrección.

## Validaciones ya ejecutadas

- Suite focalizada inicial de 139 casos: 136 aprobados y 3 pendientes por aserciones/mocks desactualizados. Los tres se corrigieron y aprobaron en la reejecución focalizada de 33 casos. No se repitió la suite completa.
- Integración final: 8 casos aprobados, incluido un caso adicional posterior a esa suite. Ejecuta loaders, guardado de asistencia y reconciliación reales con repositorios ficticios aislados: objetivo 3 con contrato 2, sesiones iniciadas/completadas, guardados repetidos, eliminación y recuperación, servicio Mixto, bonus único, recarga, inactivos y aislamiento. El portal Personalizado rechaza listado y confirmación de clases antes de modificar asistencias.
- Constancia: caso de integración aprobado para fuentes de actividad, membresías, rutina estable/inestable, datos ajenos y bloqueo de un espacio no autorizado.
- En conjunto: 140 casos distintos aprobados entre la suite y las reejecuciones focalizadas de pendientes.
- TypeScript de aplicación aprobado y build de Next.js aprobado. El primer build detectó un tipo demasiado amplio en el filtro de servicios; se corrigió y el build final pasó.
- Lint de implementación sin errores, con una advertencia preexistente por img en Asistencias. Se comprobó aparte lint de las pruebas y del filtro ajustados después de la revisión inicial.
- Diff revisado y sin errores de whitespace. No hay cambios en Prisma, dependencias, variables de entorno ni archivos de otros trabajos.

## Comprobaciones pendientes

La revisión visual en móvil/escritorio no pudo completarse. El navegador integrado no accedió a la vista HTTP local y luego la revisión automática de aprobación falló por límite de uso; la acción no se ejecutó. No se considera una revisión visual aprobada. Los archivos de la vista de prueba son locales e ignorados dentro de .vercel y no forman parte del commit. Pendiente comprobar la tarjeta en un entorno de prueba completo y Android físico antes de publicar.

La constancia personalizada necesita evidencia de una planificación histórica estable para evaluar una semana cerrada. Cuando esa evidencia no existe, muestra Sin evaluar y no genera alertas basadas en una frecuencia supuesta.

## Archivos

- app/api/asistencias/indicadores/route.ts
- app/api/asistencias/resumen/route.ts
- app/api/asistencias/route.ts
- app/api/clases/ocurrencias/route.ts
- app/api/dashboard/route.ts
- app/api/portal/clases/route.ts
- app/asistencias/page.tsx
- app/clases/page.tsx
- componentes/portal-section.tsx
- componentes/student-consistency-card.tsx
- lib/portal-service-access.ts
- lib/portal-weekly-mission-refresh.ts
- lib/sports-point-data.ts
- lib/student-consistency-data.ts
- lib/student-consistency.ts
- lib/student-points.ts
- lib/student-service.ts
- lib/weekly-attendance-data.ts
- lib/weekly-classes.ts
- lib/weekly-mission-data.ts
- lib/weekly-mission.ts
- tests/portal-personalized-home.test.ts
- tests/student-consistency-policy.test.mjs
- tests/weekly-attendance.test.ts
- tests/weekly-mission-reconciliation.test.mjs
- docs/service-weekly-goals.md
- lib/active-portal-routine.ts
- lib/personalized-weekly-goal-data.ts
- lib/personalized-weekly-goal.ts
- lib/service-weekly-bonus.ts
- tests/service-consistency-data.test.mjs
- tests/service-weekly-goals.test.ts
