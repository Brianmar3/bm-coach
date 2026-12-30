# Auditoría de puntos y cierre semanal de asistencias

La [guía de publicación manual](publicacion-ausencias-automaticas.md) contiene
las confirmaciones finales, limitaciones de la corrección manual, seguridad,
horario efectivo en Hobby y comandos PowerShell de migración/publicación/activación.

## Alcance y evidencia

Base de trabajo: `59b006c9`, rama `codex/attendance-ranking-audit`.
Espacio consultado: **BM Fuerza & Funcional**, `cmu31fjik0000hkhg6dmmdjpy`.
La auditoría de producción utilizó exclusivamente consultas en transacciones con
`SET TRANSACTION READ ONLY`; se comprobó `transaction_read_only=on`.
No se invocaron endpoints de ranking o del portal que reconcilian puntos al leer.
No se actualizaron puntos, asistencias, preferencias ni notificaciones en producción.

## Luci Albera: los 28 puntos son consistentes con el libro de movimientos

Servicio Clases; contrato histórico activo desde el 02/09/2026, frecuencia 3 días.
Período contrastado: diciembre de 2026, desde el 01/12 a las 00:00 de Argentina
hasta el 01/01/2027 a las 00:00, con límite superior exclusivo.

| Concepto | Cantidad | Puntos unitarios | Subtotal |
| --- | ---: | ---: | ---: |
| Días con asistencia presente | 9 | 2 | 18 |
| Objetivo semanal completado | 1 | 5 | 5 |
| Pago registrado en término | 1 | 5 | 5 |
| Total | 11 movimientos | | **28** |

Presentes: **02, 04, 07, 11, 14, 16, 21, 28 y 30 de diciembre**.
Cada fecha tiene exactamente un movimiento activo `sports:training:fecha`.
El historial legado y las respuestas de ocurrencias coinciden en estos nueve presentes.
No se detectaron asistencias presentes de diciembre sin movimiento ni duplicación
de puntos entre ambos orígenes. Las confirmaciones no se contaron como asistencia.

El bono `sports:weekly:2026-11-30` se ganó el **04/12**, al completar las tres
asistencias del **30/11, 02/12 y 04/12**. La asistencia de noviembre no suma como
asistencia de diciembre, pero el bono sí pertenece al mes en que se completó.
Las semanas del 07/12, 14/12 y 21/12 contienen respectivamente 2, 2 y 1 presentes:
no alcanzan la frecuencia contratada. El 28 y 30/12 son dos presentes de la semana
que cruza a enero; no constituyen por sí solos un nuevo bono de tres sesiones.

El presente del **11/12 fue cargado el 16/12 a las 11:05:18 UTC**. El movimiento
de puntos se creó en ese mismo segundo, conservando el 11/12 como fecha efectiva.
Esto explica su aparición tardía, sin trasladarlo a otro período.

No hay movimientos de logros, cargas, progreso ni otros conceptos en el total
de diciembre de Luci. Su nivel histórico «Progreso» es una clasificación por
puntos acumulados: no significa que cada movimiento mensual sea un logro.
La reproducción de eventos deportivos mediante los cálculos actuales y la misma
transacción de solo lectura produjo **23 puntos**, sin eventos faltantes,
importes diferentes ni eventos deportivos sobrantes. La evaluación de logros
no encontró logros elegibles de diciembre pendientes de acreditar.
El pago restante está registrado como pagado, con importe positivo y fecha de
pago y vencimiento **02/12/2026**: cumple la regla vigente de los 5 puntos.

### Comparación real del mismo espacio

| Cliente | Plan | Composición de diciembre | Movimientos | Total |
| --- | --- | --- | ---: | ---: |
| Luci Albera | 3 días | 9×2 asistencias + 1×5 bono + 1×5 pago | 11 | 28 |
| María Elena Romero | 3 días | 7×2 asistencias + 2×3 logros + 2×5 bonos | 11 | 30 |
| Arlu Schmunk | 3 días | 8×2 asistencias + 2×5 bonos + 1×5 pago | 11 | 31 |
| Lili Fernandez | 2 días | 8×2 asistencias + 3×5 bonos | 11 | 31 |
| Juani Sarco | 2 días | 7×2 asistencias + 1×3 logro + 3×5 bonos | 11 | 32 |

La cantidad de movimientos no permite comparar puntos sin conocer sus tipos.
Lili y Juani tienen otra frecuencia y no son equivalentes a un plan de tres días.

## Reglas encontradas y riesgos pendientes de decisión

- La política deportiva observada en diciembre otorga 2 por día entrenado,
  1 adicional por cargas válidas, 5 por objetivo semanal y 3 por logro habilitado.
  Los pagos en término mantienen 5. La política anterior otorgaba 5 por asistencia
  y 2 por sesión de misión: no corresponde aplicar esos valores al caso de diciembre.
- La creación de presentes por el entrenador llama a la reconciliación de puntos.
  **No requiere que el cliente abra la aplicación.** El portal también reconcilia
  como mecanismo de recuperación; si una reconciliación falla después de guardar
  la asistencia, el error se registra y puede haber una demora hasta otro disparador.
  No se encontró ese faltante en las nueve asistencias auditadas.
- Se deduplican entrenamientos por día y movimientos por cliente y `eventKey`.
  El ranking usa límites mensuales de Argentina, no la fecha de creación del movimiento.
- Clases utiliza asistencias reales. Personalizado utiliza sesiones de rutina
  completadas; el objetivo vigente procede de la planificación personalizada y
  conserva bonos históricos cerrados. Mixto admite clases y rutinas y deduplica días.
  La política deportiva permite el ranking de Personalizado; la política anterior
  restringía la competencia a Clases y Mixto, incluyendo diferencias en pagos.
- **Inconsistencia preexistente en Mixto:** el bono de puntos conserva el criterio
  de días combinados, pero `loadSportsWeeklyMission` presenta progreso de clases.
  Puede existir una diferencia entre el objetivo mostrado y el bono ganado.
  No se cambió esta regla ni se recalcularon históricos: requiere decidir qué
  objetivo debe gobernar el bono de Mixto antes de una corrección independiente.
- Los logros calculados usan actualmente el plan vigente para ciertos objetivos;
  la reproducción histórica de logros ante cambios de plan merece una decisión
  específica. El libro de Luci no registra un cambio de plan en el período auditado.
- El valor efectivo de `BM_POINTS_POLICY_START` en Vercel no se obtuvo desde su
  configuración: los movimientos deportivos de diciembre sí se comprobaron en la base.
  El archivo local no es prueba de la configuración de producción.

**Corrección histórica propuesta para Luci: ninguna.** Su saldo de 28 coincide
con los eventos registrados y las reglas observadas. No se preparó un backfill
ni un comando de modificación masiva de puntos.

### Por qué su historial muestra solamente presentes

El historial del entrenador consulta los registros persistidos de `class_attendances`.
El resumen semanal ya calcula faltantes virtuales con `weeklyCompliance`, sin
insertarlos allí. El portal también deriva faltantes semanales y utiliza el domingo
como fecha de presentación. Son modelos de lectura diferentes: nueve presentes
en el historial no prueban que se haya cumplido cada semana ni que haya nueve
movimientos totales de ranking. La preparación nueva unifica los cierres a partir
de una activación futura; mantiene intactos los registros históricos y presenta
los incumplimientos flexibles como semanas, sin atribuirles un día de clase.

## Inasistencias automáticas preparadas

Se agrega un cierre por espacio, cliente y semana, con unicidad en PostgreSQL.
Los cierres son registros semanales separados: **no crean presentes ni filas
ficticias de asistencia, no cambian puntos y no modifican metas o bonos**.
Su evaluación utiliza el modelo existente de asistencias y `weeklyCompliance`.

- Solo cierra la semana completa anterior, de lunes a domingo.
- Plan 3/presentes 2 produce 1; plan 5/presentes 3 produce 2, descontando estados
  manuales y excepciones correspondientes. Un día con dos sesiones cumple una vez.
- Horario fijo: únicamente se identifican faltas en oportunidades asignadas de
  clases realizadas (`COMPLETED`, clase impartida o asistencia real registrada).
  No se asume que una clase meramente programada haya ocurrido.
  Si faltan oportunidades verificadas para explicar el incumplimiento completo,
  la semana queda pendiente de revisión y no se usa para emitir alertas de constancia.
- Horario flexible explícitamente registrado: faltante semanal sin fecha de clase;
  la interfaz muestra la semana completa, no una fecha inventada.
- Clases canceladas no generan faltas. Las semanas con suspensión o feriado
  registrado se excluyen conservadoramente para revisión, sin penalización.
- Excluye inactivos, suspensiones/licencias representadas en los estados existentes,
  altas parciales y semanas con cambios o contratos históricos ambiguos.
- Clases y el componente de clases de Mixto participan. Personalizado puro no
  recibe inasistencias de clases por no completar rutinas: eso requeriría otra regla.
- El historial individual permite justificar el cierre con motivo y restaurarlo;
  registra entrenador y evita sobrescribir una corrección concurrente.
  Los estados individuales reales se corrigen por los controles de asistencia existentes.
- Las lecturas recalculan con datos actuales sin escribir: presentes tardíos,
  justificaciones y cancelaciones posteriores eliminan los faltantes correspondientes.
- El informe semanal, su CSV, el historial del portal y constancia reciben el
  cierre canónico cuando se activa. Los objetivos y ranking siguen contando solo
  entrenamientos reales. Justificar un cierre no agrega presencia ni puntos.
- Se reutiliza `/api/cron/student-consistency`, antes del bloqueo de envíos:
  los cierres no requieren activar notificaciones. No se agregó una tarea programada.

## Publicación y activación manual pendientes

Migración aditiva: `20261230150000_student_attendance_closures`.
Fue ejecutada únicamente en PostgreSQL WASM local aislado con clientes ficticios.
Se generaron tipos Prisma locales; **no se aplicó a producción**.

Variables nuevas, todas de servidor:

```dotenv
AUTOMATIC_ABSENCES_ENABLED=false
AUTOMATIC_ABSENCES_WORKSPACE_IDS=
AUTOMATIC_ABSENCES_START_WEEK=
```

No se modificaron archivos de entorno. Para una activación posterior autorizada,
la lista puede contener únicamente `cmu31fjik0000hkhg6dmmdjpy` y la fecha debe ser
un lunes futuro elegido explícitamente. Aplicar primero la migración en el entorno
autorizado, desplegar y luego activar. Ninguno de esos pasos se ejecutó.

La tarea existente está configurada los lunes a **11:15 UTC / 08:15 Argentina**,
con `maxDuration=60`. El horario efectivo depende del proveedor; esta intervención
no cambia su configuración ni verifica la puntualidad de ejecución en producción.
Solo procesa la semana anterior: una ejecución omitida requiere revisar esa semana
antes de autorizar recuperación. No hay recuperación histórica automática.
La lista debe permanecer pequeña; no se ensayó carga real de múltiples espacios.

Las restricciones del piloto de constancia y el bloqueo global
`CONSISTENCY_NOTIFICATIONS_ENABLED` permanecen intactos. Este trabajo no envía
notificaciones por las inasistencias ni habilita envíos de constancia.

## Validación y límites

**90 pruebas aprobadas** de cálculo, cierre, permisos, correcciones, persistencia,
unicidad e aislamiento en base local. Pruebas existentes de política deportiva,
metas semanales, ranking, asistencia semanal y portal. TypeScript, lint focalizado
y build local con un trabajador. Los datos de prueba no se insertaron en producción.

No hay un modelo específico de vacaciones separado de los estados/suspensiones
registrados: no se infieren ausencias justificadas de texto libre. Los clientes sin
frecuencia histórica verificable o sin modalidad flexible explícita quedan para
revisión; no se inventan obligaciones. Las suspensiones excluyen conservadoramente
toda la semana en esta primera versión.

No se validó el flujo en un Android real ni se ejecutó el cron en producción.
Los tests de interfaz verifican la presentación y la ausencia de fechas ficticias;
la revisión visual completa con sesión real queda pendiente de un entorno aislado.

Prisma validó el esquema con dos advertencias preexistentes sobre relaciones
`SetNull` con campos obligatorios; no se modificaron esas relaciones.

## Archivos de la intervención

- `lib/automatic-absence.ts`
- `lib/automatic-absence-data.ts`
- `lib/weekly-attendance-data.ts`
- `lib/weekly-attendance.ts`
- `lib/student-attendance-history.ts`
- `lib/student-consistency-data.ts`
- `lib/portal-attendance-data.ts`
- `lib/portal-attendance.ts`
- `app/api/admin/alumnos/[id]/attendance-history/route.ts`
- `app/api/asistencias/semana/route.ts`
- `app/api/cron/student-consistency/route.ts`
- `componentes/automatic-attendance-closures.tsx`
- `componentes/student-attendance-history.tsx`
- `componentes/weekly-attendance-history.tsx`
- `componentes/portal-attendance.tsx`
- `prisma/schema.prisma`
- `prisma/migrations/20261230150000_student_attendance_closures/migration.sql`
- `tests/automatic-absence.test.ts`
- `tests/automatic-absence-integration.test.mjs`
- `docs/auditoria-puntos-asistencias.md`
- `docs/publicacion-ausencias-automaticas.md`

No se modificaron las funciones de adjudicación de puntos, el ranking, el calendario
del cron, dependencias ni archivos de entorno. Los helpers y la evidencia local de
lectura están ignorados bajo `.vercel`; no forman parte de los cambios publicables.
