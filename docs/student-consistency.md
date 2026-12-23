# Seguimiento de constancia — trabajo local pendiente de publicación

Rama: `codex/student-consistency`.
Worktree: `C:\bmcoach-local\.vercel\student-consistency`.
Base: `11675262` de origin/main. No se realizaron commits, push, merge ni despliegues. No se modificaron datos de producción ni se enviaron notificaciones reales.

## Reglas implementadas

Se evalúan únicamente las últimas semanas cerradas, de lunes a domingo en Argentina. Nunca se considera incumplida la semana actual. Se muestran cuatro semanas de evolución.

Umbral de seguimiento: asistencias reales por día menores o iguales a floor(frecuencia × 0.6). Produce 3/5, 1/3, 1/2; para frecuencias 1, 4, 6 y 7 produce 0, 2, 3 y 4. Las confirmaciones no cuentan. Varias clases en un mismo día no multiplican la asistencia semanal.

Riesgo: cero asistencias en una semana evaluable, o dos semanas consecutivas por debajo del umbral con la misma frecuencia. Constante significa que no se detectó esa señal de alerta, no que necesariamente se cumplió el 100% del plan. La etiqueta de riesgo no constituye una predicción de abandono.

Por precaución, quedan sin evaluar las semanas con registros desconocidos, oportunidades insuficientes, justificadas, clases canceladas, cierres registrados, incorporación reciente, cambios de estado o plan durante la semana, servicio exclusivamente personalizado o historial de membresía insuficiente. Se conserva el motivo en el listado.

## Presentación final solicitada

Atención hoy permanece después de las métricas, en su posición original. Constancia se ubica inmediatamente encima del Ranking, en la misma columna de escritorio. Inicialmente muestra los tres indicadores y el control de consulta; las explicaciones y los alumnos quedan dentro de un details cerrado. Verde, ámbar y rojo usan variables semánticas del tema, con color sutil de fondo y borde. El listado permite filtrar estados y abrir la ficha del alumno.

El último ajuste solo cambió ubicación, marcado y CSS del bloque. Las reglas y las notificaciones no se modificaron durante ese ajuste.

## Activación futura — no ejecutada

1. Respaldar la base y revisar/aplicar la migración aditiva `20261224100000_student_consistency`, que agrega CONSISTENCY a los dos enums de notificaciones. No cambia tablas ni datos existentes. Generar Prisma y desplegar con el envío desactivado.
2. Mantener `CONSISTENCY_NOTIFICATIONS_ENABLED=false` o sin definir mientras se revisan los datos. El reporte por workspace puede consultarse al activar y guardar Seguimiento de constancia en Configuración → Notificaciones.
3. Reutilizar CRON_SECRET y la configuración existente de Web Push/Firebase; no se necesitan credenciales nuevas ni servicios externos.
4. Tras una validación autorizada, establecer `CONSISTENCY_NOTIFICATIONS_ENABLED=true`. La tarea agregada a vercel.json ejecuta `/api/cron/student-consistency` los lunes a las 11:15 UTC (08:15 Argentina). Verificar que el plan de alojamiento admite la programación y su duración.
5. Cada entrenador debe activar y guardar su opción. Por defecto está desactivada. Para detener envíos globalmente quitar la variable o ponerla en false; para un espacio desactivar su opción y guardar.

## Notificaciones y duplicados

Se reutilizan el centro de notificaciones, sendStudentPush y dispatchTrainerPush; solo se utilizan dispositivos/suscripciones activos y autorizados según el mecanismo existente. No se agrega correo, SMS ni un proveedor nuevo. No existe una preferencia previa por categoría constancia: se respetan los controles de dispositivos existentes.

Las claves incluyen workspace, destinatario y semana de envío. Los índices únicos existentes se reclaman antes del push, incluso ante ejecuciones simultáneas. Hay como máximo una notificación interna de constancia por alumno y semana y un resumen por entrenador y semana si hay casos. Las solicitudes duplicadas no vuelven a disparar el envío. Los fallos de push no se reintentan automáticamente; un cierre inesperado después de persistir puede dejar el aviso interno sin push. No se promete entrega exactamente una vez por dispositivo, que depende del proveedor.

## Validaciones

- 14 pruebas aprobadas: 8 específicas y 6 de regresión del Dashboard.
- Base aislada PGlite en memoria: migración real de enums y restricciones únicas equivalentes a notificaciones, concurrentes/repetidas, siguiente semana, desactivación y separación entre espacios. Se usaron alumnos ficticios; los transportes de envío fueron contadores, nunca proveedores reales.
- Cargador real de reportes probado con adaptadores de datos ficticios: alumnos recientes, inactivos, cambios de plan, licencias/suspensiones, justificadas y workspace ajeno. No es una integración de Prisma contra una copia completa de producción.
- Lint de los archivos afectados aprobado. TypeScript de aplicación aprobado.
- Build final de producción aprobado, incluida la compilación del ajuste visual, TypeScript y generación de las 87 páginas.
- Galería local con los componentes reales y respuestas ficticias: móvil 390 px y escritorio 1440 px, oscuro/claro y marca azul. Atención hoy antes de constancia, constancia antes del Ranking, detalle cerrado de inicio, apertura/cierre voluntaria, filtros y enlaces a fichas comprobados; sin desbordamiento horizontal.
- No se realizó prueba física de Android ni pruebas con dispositivos push reales.
- Capturas locales no versionadas: `.vercel/constancy-mobile-final.jpg` y `.vercel/constancy-desktop-final.jpg`.

## Límites que deben conocerse antes de publicar

No se encontraron entidades independientes para vacaciones, licencias ni calendario de feriados. Se respetan cuando se registran mediante suspensiones de alumno/membresía, justificadas, cancelaciones o cierres de jornada. No pueden detectarse excepciones que no estén registradas. Un cierre excluye conservadoramente la semana completa del workspace, incluso para alumnos no afectados por ese día.

La falta de una asistencia registrada no se convierte automáticamente en ausencia. Se requiere información suficiente para evitar culpar al alumno por un registro incompleto del entrenador. Esto reduce cobertura cuando no se completa la asistencia o el historial.

Los planes personalizados sin clases no se evalúan usando sesiones de rutina como sustituto de asistencia. Incorporarlos requiere acordar y registrar una fuente de asistencia real comparable. No se incorporaron criterios inventados.

Las consultas reutilizan el reporte semanal existente para cuatro semanas; antes de activar masivamente, medir la duración del cron con el volumen real y el límite de ejecución del alojamiento. La tarea procesa los espacios secuencialmente y las claves hacen segura una repetición tras un fallo, pero no se añadió una cola distribuida.

## Archivos modificados/nuevos

- app/api/admin/constancia/route.ts
- app/api/cron/student-consistency/route.ts
- app/api/store/[collection]/route.ts
- app/configuracion/page.tsx
- app/dashboard/page.tsx
- componentes/student-consistency-card.tsx
- componentes/student-consistency-card.module.css
- lib/student-consistency.ts
- lib/student-consistency-data.ts
- lib/student-consistency-delivery.ts
- types/gestion.ts
- prisma/schema.prisma
- prisma/migrations/20261224100000_student_consistency/migration.sql
- vercel.json
- tests/student-consistency.test.mjs
- tests/trainer-dashboard-presentation.test.mjs
- docs/student-consistency.md
