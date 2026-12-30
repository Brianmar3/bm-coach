# Publicación manual del cierre semanal de ausencias

Estos comandos se entregan para ejecutar personalmente en PowerShell desde VS Code.
Ejecutar los bloques en orden, en la misma terminal, para conservar las variables
de control entre pasos. Detenerse ante cualquier error.
No se ejecutaron push, despliegues, cambios de variables remotas ni migraciones
en producción durante el cierre del trabajo. No repetir las 90 pruebas aprobadas.

## Comportamiento confirmado

- Frecuencia tomada de `StudentMembershipHistory.frequencyDays` para la semana
  evaluada, con un contrato activo estable que cubra toda la semana.
- Solo clientes activos de Clases y Mixto, en su componente de clases. No cuentan
  rutinas ni confirmaciones como presentes; Personalizado puro queda excluido.
- Las semanas con suspensión o feriado registrado se excluyen conservadoramente
  completas. Altas, bajas, suspensiones y cambios de plan dentro de la semana
  también excluyen esa semana. No se prorratean ni se inventan oportunidades.
- Fijos: oportunidades asignadas históricamente y clases efectivamente realizadas.
  Flexibles: incumplimiento por semana, sin asignar un día de clase ficticio.
- Solo se procesa la semana anterior y nunca una semana anterior a
  `AUTOMATIC_ABSENCES_START_WEEK`. Elegir un lunes futuro al activar.
- Unicidad por espacio/cliente/semana y `upsert` sin sobrescribir correcciones;
  presentes y estados manuales se deduplican por día en el cálculo.
- Los registros reales cargados después se reflejan al consultar el cierre.
- No se escriben movimientos de puntos ni se descuentan puntos por estas ausencias.

La corrección disponible está en ficha del cliente → historial → **Corregir cierre**:
permite justificar las inasistencias del cierre con un motivo y restaurar la
evaluación automática. En horarios fijos también se puede revisar la asistencia
del día y cargar su estado real. **En flexibles la interfaz justifica el cierre
completo; no ofrece selección individual de cada faltante.** No se agregó ese
selector en este cierre del trabajo.

## Ejecución en Vercel

Se reutiliza el cron existente `/api/cron/student-consistency`, con expresión
`15 11 * * 1`: lunes 11:15 UTC, equivalente a **08:15 Argentina (UTC−3)**.
Evalúa el lunes-domingo anterior. Hay tres cron jobs en `vercel.json`; no se agregó otro.
La programación semanal es compatible con Hobby. La documentación actual admite
100 cron jobs por proyecto y Hobby no garantiza el minuto: la ejecución puede
ocurrir en la hora UTC programada, es decir, **08:00–08:59 Argentina los lunes**.
No afirmar que correrá exactamente a las 08:15.
[Límites oficiales](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing).

La ruta conserva `maxDuration=60` segundos. Ese es el límite configurado de esta
función, no el máximo general de todos los planes. Es compatible con el máximo
Hobby actual con Fluid compute; la configuración efectiva del proyecto y su
consumo no se consultaron ni modificaron.
[Duración de funciones](https://vercel.com/docs/functions/configuring-functions/duration).

La ruta exige `Authorization: Bearer <CRON_SECRET>` y devuelve 401 si falta el
secreto o no coincide. Vercel agrega esa cabecera al cron de Production usando
la variable del despliegue. Conservar el secreto existente y verificar que esté
configurado en Production; no imprimirlo ni ponerlo en el repositorio.
Además se exige activación explícita, lista autorizada de espacios y semana inicial.
[Seguridad y despliegues del cron](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs).

La unicidad evita cierres duplicados ante reintentos/concurrencia. Un timeout puede
dejar un lote parcial: revisar los logs y reintentar dentro de la misma semana.
No hay recuperación automática de semanas anteriores si se pierde una ejecución.
Mantener inicialmente un solo espacio; no se ensayó carga multiespacio en producción.

La respuesta `{ enabled: false }` de esta ruta describe el bloqueo de notificaciones:
el cierre de ausencias se ejecuta antes de ese bloqueo. No significa necesariamente
que no se haya procesado un cierre. Verificarlo en el historial y los logs.

## 1. Seleccionar el worktree y el proyecto

```powershell
Set-Location 'C:\bmcoach-local\.vercel\attendance-ranking-audit'
$ErrorActionPreference = 'Stop'
if ((git branch --show-current).Trim() -ne 'codex/attendance-ranking-audit') {
    throw 'La rama no corresponde a este trabajo.'
}
if (git status --porcelain) { throw 'El worktree debe estar limpio antes de publicar.' }
$releaseCommit = (git rev-parse HEAD).Trim()
npx --yes vercel@latest link --project bm-training-app
if ($LASTEXITCODE -ne 0) { throw 'No se pudo vincular el proyecto.' }
```

En la selección de cuenta/equipo, comprobar que sea el proyecto existente
**bm-training-app** asociado a `app.arezges.com`. No crear un proyecto nuevo.
Los comandos de entorno se apoyan en ese vínculo.

## 2. Mantener desactivados cierres y notificaciones durante la publicación

```powershell
npx --yes vercel@latest env add AUTOMATIC_ABSENCES_ENABLED --environment production --value false --force
if ($LASTEXITCODE -ne 0) { throw 'No se pudo guardar el bloqueo de ausencias.' }
npx --yes vercel@latest env add CONSISTENCY_NOTIFICATIONS_ENABLED --environment production --value false --force
if ($LASTEXITCODE -ne 0) { throw 'No se pudo guardar el bloqueo de notificaciones.' }
```

Estos cambios se aplican a **nuevos despliegues**. No alteran instantáneamente uno
ya publicado. No modificar el allowlist existente de constancia ni activar push.
[Variables por CLI](https://vercel.com/docs/cli/env).

## 3. Migración: copia de seguridad y verificación de pendientes

Migración necesaria: `20261230150000_student_attendance_closures`.
Es aditiva: crea `student_attendance_closures`, índices, restricción de modalidad y
referencia al cliente. No rellena históricos ni toca puntos o asistencias reales.
Antes de aplicarla, disponer de una copia/restauración de Neon Production y verificar
la conexión al proyecto correcto. Usar la conexión directa de migración de Neon.
No usar `db push`, `migrate dev`, `migrate reset` ni marcar migraciones como resueltas.

El siguiente bloque solicita la conexión sin guardarla en el archivo ni imprimirla.
Su comprobación previa es de solo lectura y aborta si hay otras migraciones pendientes,
migraciones fallidas o diferencias en el historial aplicado. Solo después ejecuta
`migrate deploy`, que sí modifica la base cuando vos ejecutes este bloque.

```powershell
$previousDatabaseUrl = $env:DATABASE_URL
$migrationCredential = Read-Host 'DATABASE_URL directa de Neon Production' -AsSecureString
try {
    $env:DATABASE_URL = [System.Net.NetworkCredential]::new('', $migrationCredential).Password
    @'
import fs from 'node:fs';
import { PrismaClient } from '@prisma/client';
const db = new PrismaClient({ log: [] });
try {
  const rows = await db.$transaction(async tx => {
    await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
    return tx.$queryRawUnsafe('SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations"');
  });
  if (rows.some(row => !row.finished_at && !row.rolled_back_at)) throw new Error('Migración fallida pendiente de revisión.');
  const local = fs.readdirSync('prisma/migrations', { withFileTypes: true }).filter(item => item.isDirectory()).map(item => item.name);
  const applied = new Set(rows.filter(row => row.finished_at && !row.rolled_back_at).map(row => row.migration_name));
  if ([...applied].some(name => !local.includes(name))) throw new Error('La base tiene migraciones que esta rama no contiene.');
  const pending = local.filter(name => !applied.has(name));
  if (pending.length !== 1 || pending[0] !== '20261230150000_student_attendance_closures') throw new Error('No está pendiente exclusivamente la migración esperada.');
  console.log('Verificación correcta: únicamente la migración de cierres está pendiente.');
} catch {
  console.error('Preverificación bloqueada. Revisar conexión e historial de migraciones antes de continuar.');
  process.exitCode = 1;
} finally { await db.$disconnect(); }
'@ | node --input-type=module
    if ($LASTEXITCODE -ne 0) { throw 'Se canceló la migración por la preverificación.' }
    npx prisma migrate deploy
    if ($LASTEXITCODE -ne 0) { throw 'La migración falló: detener la publicación y revisar el estado.' }
    npx prisma migrate status
    if ($LASTEXITCODE -ne 0) { throw 'Revisar el estado final de migraciones.' }
}
finally {
    $env:DATABASE_URL = $previousDatabaseUrl
    Remove-Variable migrationCredential -ErrorAction SilentlyContinue
}
```

Si ya se aplicó la migración, este guard aborta intencionalmente: consultar el estado
y no volver a ejecutar `deploy` como si fuera una migración pendiente nueva.

## 4. Publicar el commit mediante Git

```powershell
git fetch origin
if ($LASTEXITCODE -ne 0) { throw 'No se pudo actualizar origin.' }
if ((git rev-parse HEAD).Trim() -ne $releaseCommit) { throw 'Cambió el commit a publicar.' }
if (git status --porcelain) { throw 'Hay cambios locales pendientes.' }
git merge-base --is-ancestor origin/main HEAD
if ($LASTEXITCODE -ne 0) { throw 'origin/main avanzó: integrar y revisar antes de publicar; no forzar el push.' }
git push origin HEAD:main
if ($LASTEXITCODE -ne 0) { throw 'El push fue rechazado. No usar force.' }
```

Esperar que la integración Git de Vercel termine en **Ready / Production** con
`$releaseCommit` y comprobar el dominio. Si el proyecto no despliega automáticamente,
usar `npx --yes vercel@latest deploy --prod` desde este worktree vinculado y limpio.
No ejecutar ambos mecanismos simultáneamente.
Esta primera versión publicada mantiene la funcionalidad desactivada.

## 5. Activar únicamente BM Fuerza & Funcional

Ejecutar después de comprobar la migración y el despliegue anterior.
La fecha se calcula nuevamente al activar y es el próximo lunes de Argentina,
incluso si hoy fuera lunes. No usar una fecha histórica ni modificarla hacia atrás.

```powershell
if ((git rev-parse HEAD).Trim() -ne $releaseCommit) { throw 'Cambió el commit validado.' }
if (git status --porcelain) { throw 'El worktree no está limpio.' }
$argentinaToday = [TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTimeOffset]::UtcNow, 'Argentina Standard Time').Date
$daysToMonday = (8 - [int]$argentinaToday.DayOfWeek) % 7
if ($daysToMonday -eq 0) { $daysToMonday = 7 }
$startWeek = $argentinaToday.AddDays($daysToMonday).ToString('yyyy-MM-dd')
Write-Host "Primera semana evaluable: $startWeek. Se cerrará el lunes siguiente."
npx --yes vercel@latest env add AUTOMATIC_ABSENCES_WORKSPACE_IDS --environment production --value cmu31fjik0000hkhg6dmmdjpy --force
if ($LASTEXITCODE -ne 0) { throw 'No se pudo guardar el espacio autorizado.' }
npx --yes vercel@latest env add AUTOMATIC_ABSENCES_START_WEEK --environment production --value $startWeek --force
if ($LASTEXITCODE -ne 0) { throw 'No se pudo guardar la semana inicial.' }
npx --yes vercel@latest env add CONSISTENCY_NOTIFICATIONS_ENABLED --environment production --value false --force
if ($LASTEXITCODE -ne 0) { throw 'No se pudo conservar el bloqueo de notificaciones.' }
npx --yes vercel@latest env add AUTOMATIC_ABSENCES_ENABLED --environment production --value true --force
if ($LASTEXITCODE -ne 0) { throw 'No se pudo activar el cierre semanal.' }
npx --yes vercel@latest deploy --prod
if ($LASTEXITCODE -ne 0) { throw 'La activación no quedó desplegada: revisar Vercel.' }
```

`deploy --prod` publica el mismo código con las nuevas variables; no basta con
cambiar las variables. En Vercel comprobar Production/Ready, dominio, cron activo y
`CRON_SECRET` configurado. El primer cierre será el lunes posterior a `$startWeek`.
No llamar manualmente al endpoint para completar semanas anteriores.
[Despliegue por CLI](https://vercel.com/docs/cli/deploy).

Para desactivar posteriormente sin borrar cierres, cambiar la variable y desplegar:

```powershell
npx --yes vercel@latest env add AUTOMATIC_ABSENCES_ENABLED --environment production --value false --force
if ($LASTEXITCODE -ne 0) { throw 'No se pudo guardar la desactivación.' }
npx --yes vercel@latest deploy --prod
if ($LASTEXITCODE -ne 0) { throw 'No se pudo desplegar la desactivación.' }
```

## Mixto: impacto y solución recomendada, sin implementar

Sí puede existir un bono acreditado aunque la pantalla muestre una meta incompleta:
por ejemplo, contrato de 3 días con 2 días de clases y 1 día de rutina, todos distintos.
El cálculo combinado puede otorgar +5 mientras la pantalla muestra 2/3 clases.
No es un descuento ni un duplicado: son dos criterios diferentes para el mismo
objetivo mostrado. No afecta el desglose comprobado de Luci, cuyo servicio es Clases.

Recomendación: compartir una única función de objetivo para la visualización y
la bonificación de Mixto, conservando inicialmente el criterio vigente de días
combinados, un entrenamiento por día y un solo bono de +5 por semana. Identificarlo
como objetivo de entrenamientos y mantener separado el cumplimiento del componente
de clases usado para ausencias. Si se prefiere que el bono dependa solo de clases,
eso sería un cambio de regla que requiere autorización y fecha de vigencia, sin
recalcular ni descontar premios históricos automáticamente.

## Validaciones conservadas

90 pruebas, lint focalizado, TypeScript y build aprobados en el trabajo anterior;
no se repitieron durante este cierre. Solo se revisaron diff, configuración,
documentación de publicación y sintaxis de los bloques PowerShell.
La revisión visual con sesión real/Android sigue pendiente. No se alteró la
implementación para cerrar el trabajo ni se corrigieron puntos históricos.
