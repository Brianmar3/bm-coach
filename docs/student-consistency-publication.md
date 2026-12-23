# Publicación manual de constancia — NO EJECUTADA

## Piloto exclusivo confirmado

El usuario confirmó mediante lectura en Neon Production el workspace **cmu31fjik0000hkhg6dmmdjpy — BM Fuerza & Funcional**. Es el ÚNICO espacio autorizado para esta publicación. La declaración local está en config/student-consistency-pilot.json, con notificationsEnabled=false.

La política del servidor continúa cerrada por defecto: solo admite IDs exactos de CONSISTENCY_ALLOWED_WORKSPACE_IDS. El archivo de publicación NO es un fallback del servidor ni activa envíos. No se modificaron variables de Vercel ni se realizó ninguna operación de producción.

No repetir la consulta de identificación ni las pruebas aprobadas. Antes de publicar solo queda comprobar el equipo/proyecto, la configuración efectiva de Functions y las puertas operativas de respaldo y migración descritas abajo.

## Configuración confirmada en código

- Migración pendiente nueva: 20261224100000_student_consistency. Agrega CONSISTENCY a StudentNotificationType y TrainerNotificationType. No modifica datos existentes ni el historial.
- CONSISTENCY_ALLOWED_WORKSPACE_IDS: lista de IDs exactos separados por coma. Valor definitivo de Production: cmu31fjik0000hkhg6dmmdjpy, sin ningún otro ID. Sin comodines, slugs ni nombres. Valor malformado bloquea toda la lista.
- CONSISTENCY_NOTIFICATIONS_ENABLED=false inicialmente. Los envíos requieren simultáneamente valor true, ID autorizado y consistencyEnabled=true guardado por el entrenador. No habilitar true sin autorización posterior.
- Se reutilizan DATABASE_URL, CRON_SECRET, NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT y la configuración Firebase existente. No rotarlas ni pegarlas en el chat/Git. Revisar sus nombres concretos en la configuración nativa existente si se necesita diagnosticar Android; no crear credenciales nuevas.
- Endpoint autenticado: GET /api/cron/student-consistency, Authorization: Bearer CRON_SECRET.
- vercel.json: 15 11 * * 1. Lunes 11:15 UTC / 08:15 Argentina nominal. En Hobby la ejecución es dentro de la hora UTC programada: lunes 08:00–08:59 Argentina; no se garantiza el minuto 15. Evalúa la semana anterior completa y muestra hasta cuatro semanas. El push se programa después de persistir el aviso; no se promete una hora exacta de recepción.
- Según documentación actual, los crons admiten hasta 100 por proyecto en todos los planes. Esta sería la tercera tarea. Frecuencia semanal compatible con Hobby y Pro; en Hobby el inicio puede variar dentro de la hora. El endpoint ahora declara maxDuration=60 segundos, compartidos con after/push. Hobby con Fluid Compute permite hasta 300 segundos, pero esta ruta se limita expresamente a 60. El ajuste también respeta el máximo de 60 de Hobby sin Fluid; verificar la configuración efectiva del despliegue antes de activar. No se midió aún su duración con alumnos reales. Compatibilidad de frecuencia no equivale a confirmación del plan ni de sus condiciones comerciales.
- Fuentes: https://vercel.com/changelog/cron-jobs-now-support-100-per-project-on-every-plan y https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing .
- Duplicados: claves por workspace/destinatario/semana e índices únicos existentes, reclamados antes del push. Ejecuciones repetidas/concurrentes no vuelven a enviar. Un fallo entre persistencia y envío puede dejar aviso interno sin push; no hay reintento automático ni garantía exactamente una vez del proveedor.

## Orden de publicación cuando se resuelvan las puertas pendientes

Configurar false en Vercel Production primero. Verificar que el push a main dispara despliegue automático y no ejecutarlo antes del respaldo/migración. No usar un comando de despliegue adicional si el proyecto ya despliega desde Git.

### 1. Estado, commit local y actualización de referencias

```powershell
Set-Location 'C:\bmcoach-local\.vercel\student-consistency'
git branch --show-current
git status --short
git diff --check
# Revisar SOLO los archivos listados en docs/student-consistency.md.
# Hacer el commit desde Source Control de VS Code después de revisar el piloto exclusivo.
git fetch origin
if ($LASTEXITCODE -ne 0) { throw 'No se pudo actualizar origin.' }
git log --oneline origin/main..HEAD
```

### 2. Respaldo y migración: terminal privada, base comprobada

Usar una terminal PowerShell sin transcripción ni grabación. La URL directa de producción se obtiene desde su administrador y se introduce con entrada oculta; nunca se escribe como literal en un comando. No cambiar la variable persistida de Vercel. Tener instaladas herramientas PostgreSQL compatibles con la versión del servidor.

```powershell
$privateUrl = Read-Host 'URL DIRECTA de la base de producción confirmada' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($privateUrl)
try { $env:DATABASE_URL = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
$connection = [Uri]$env:DATABASE_URL
$env:PGHOST = $connection.Host
$env:PGPORT = if ($connection.Port -gt 0) { [string]$connection.Port } else { '5432' }
$env:PGDATABASE = [Uri]::UnescapeDataString($connection.AbsolutePath.TrimStart('/'))
$parts = $connection.UserInfo.Split(':',2)
$env:PGUSER = [Uri]::UnescapeDataString($parts[0])
$env:PGPASSWORD = [Uri]::UnescapeDataString($parts[1])
$env:PGSSLMODE = 'require'
# Verificar PRIVADAMENTE host/base contra la conexión de producción confirmada.
# NO continuar si no coinciden; no imprimir DATABASE_URL, connection ni parts.
pg_dump --version
psql -X -v ON_ERROR_STOP=1 -c 'SHOW server_version;'
# pg_dump debe ser de la misma versión mayor o superior al servidor.
$backupFolder = Read-Host 'Carpeta PRIVADA de respaldo, fuera del repositorio'
New-Item -ItemType Directory -Force -Path $backupFolder | Out-Null
$backup = Join-Path $backupFolder ('arezges-before-constancy-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.dump')
pg_dump --format=custom --file=$backup 2> (Join-Path $backupFolder 'pg_dump.stderr.txt')
if ($LASTEXITCODE -ne 0 -or !(Test-Path $backup) -or (Get-Item $backup).Length -eq 0) { throw 'Falló el respaldo. Detenerse.' }
pg_restore --list $backup > (Join-Path $backupFolder 'backup-contents.txt')
if ($LASTEXITCODE -ne 0) { throw 'Respaldo ilegible. Detenerse.' }
```

Antes de migrar, restaurar ese archivo en una base aislada UTF-8 creada desde template0 usando otra terminal/conexión: `createdb --template=template0 --encoding=UTF8 arezges_constancy_restore_check` y `pg_restore --exit-on-error --no-owner --no-privileges --dbname=arezges_constancy_restore_check $backup`. Confirmar previamente que esa segunda conexión es aislada y no producción. Una lista legible NO sustituye la restauración completa.

En la terminal de producción confirmada, inspeccionar migraciones:

```powershell
npx prisma migrate status
# Continuar SOLO si la única pendiente es 20261224100000_student_consistency
# y no hay fallidas, drift ni diferencias de checksums. No editar _prisma_migrations.
# Si aparece cualquier otra pendiente, DETENERSE: migrate deploy aplicaría todas.
npx prisma migrate deploy
if ($LASTEXITCODE -ne 0) { throw 'Falló la migración. No publicar.' }
npx prisma migrate status
# Al finalizar la sesión privada:
Remove-Item Env:DATABASE_URL,Env:PGHOST,Env:PGPORT,Env:PGDATABASE,Env:PGUSER,Env:PGPASSWORD,Env:PGSSLMODE -ErrorAction SilentlyContinue
$connection=$null; $parts=$null; $privateUrl=$null
```

### 3. Integración desde un worktree limpio y push manual

Solo cuando piloto exclusivo, plan, respaldo restaurable, migración y variable false estén confirmados. Estos comandos NO se ejecutaron. Los cambios deben estar confirmados localmente antes.

```powershell
Set-Location 'C:\bmcoach-local'
git fetch origin
if ($LASTEXITCODE -ne 0) { throw 'Fetch fallido.' }
git worktree add '.vercel\publish-student-consistency' -b publicar-student-consistency origin/main
if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar integración.' }
Set-Location 'C:\bmcoach-local\.vercel\publish-student-consistency'
git merge --no-ff codex/student-consistency
if ($LASTEXITCODE -ne 0) { throw 'Resolver integración antes de continuar.' }
git status --short
# Ejecutar los checks documentados en el proyecto y revisar el diff final.
git diff --stat origin/main..HEAD
# ESTE comando puede disparar el despliegue de producción:
git push origin HEAD:main
if ($LASTEXITCODE -ne 0) { throw 'Push rechazado. No forzar.' }
```

### 4. Comprobación y piloto

Esperar Ready en Vercel y comprobar ambos dominios, sesiones y Dashboard con envíos false. Revisar el cron registrado sin invocarlo contra alumnos reales. Activar/guardar el seguimiento solo en tu espacio; comprobar que los demás continúan desactivados y que la lista permitida los excluye aunque intenten activarlo.

Revisar manualmente alumnos señalados, planes históricos y excepciones antes de true. Activar los envíos mediante un nuevo despliegue que incorpore la variable true solo después de aprobar esos datos y el filtro exclusivo. Una edición de variables no altera por sí sola el entorno del despliegue existente.

Revisar la primera ejecución semanal, aviso interno, resumen y push autorizado. No usar cuentas reales para pruebas repetidas. Para detener: false y redeploy; desactivar y guardar la opción del workspace. Los avisos ya entregados no se pueden retirar del dispositivo.

## Variables definitivas: carga manual desde VS Code, NO EJECUTAR AHORA

ID ya confirmado. Cargar exclusivamente la declaración local en Production; mantener siempre false hasta una autorización posterior de envíos. CLI Vercel autenticada y vinculada al proyecto/equipo correcto:

```powershell
# Comprobar primero el proyecto/equipo vinculado: debe ser bm-training-app de producción.
# Si la variable NO existe, usar add; si ya existe, editarla en Settings > Environment Variables.
# No ejecutar ambos métodos ni volver a crear credenciales.
$pilot = Get-Content 'C:\bmcoach-local\.vercel\student-consistency\config\student-consistency-pilot.json' -Raw | ConvertFrom-Json
if ($pilot.workspaceId -ne 'cmu31fjik0000hkhg6dmmdjpy' -or $pilot.notificationsEnabled -ne $false) { throw 'Declaración de piloto inesperada. Detenerse.' }
$pilot.workspaceId | npx vercel env add CONSISTENCY_ALLOWED_WORKSPACE_IDS production
if ($LASTEXITCODE -ne 0) { throw 'No se pudo cargar la lista. Si existe, editarla en Vercel y verificar su valor exacto.' }
'false' | npx vercel env add CONSISTENCY_NOTIFICATIONS_ENABLED production
if ($LASTEXITCODE -ne 0) { throw 'No se pudo confirmar el interruptor false. No publicar.' }
```

Si ya existen, usar la interfaz de Vercel para actualizar sus valores en Production y conservarlas desactivadas en Preview/Development. La edición de variables aplica a nuevos despliegues; no se debe ejecutar redeploy ni push durante esta preparación. Reutilizar las instrucciones de respaldo/migración/integración anteriores solo después de confirmación de identidad y revisión del proyecto.

Verificación técnica Hobby (documentación consultada): tres entradas en vercel.json, dos diarias y una semanal; límite de 100 por proyecto y frecuencia mínima diaria por tarea, por lo que esta programación es admisible. No se comprobó el inventario de tareas creadas fuera del repositorio ni la configuración Fluid del proyecto mediante una cuenta de Vercel. Fuentes: https://vercel.com/docs/plans/hobby , https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing , https://vercel.com/docs/functions/configuring-functions/duration .

Validación focalizada: tres pruebas nuevas aprobadas (lista vacía/malformada, coincidencia exacta, interruptor explícito, cron autenticado bloqueando tenant ajeno incluso si el repositorio lo devuelve activo, reporte rechazado antes de consultar alumnos). Lint y TypeScript de aplicación aprobados. No se repitieron las pruebas de asistencia, duplicados y UI ya aprobadas. Ningún envío real ni cambio de variables, migración, commit, push o despliegue.

## Commit local manual desde VS Code — comandos preparados, no ejecutados

Después de revisar Source Control, confirmar que la terminal está en codex/student-consistency. No usar git add . ni incluir .vercel, entornos o respaldos. Agregar exclusivamente los archivos de constancia y sus pruebas/documentación listados en docs/student-consistency.md, más lib/student-consistency-policy.ts, tests/student-consistency-policy.test.mjs, docs/student-consistency-publication.md y config/student-consistency-pilot.json. Se pueden seleccionar en Source Control de VS Code.

```powershell
Set-Location 'C:\bmcoach-local\.vercel\student-consistency'
if ((git branch --show-current) -ne 'codex/student-consistency') { throw 'Rama incorrecta.' }
git status --short
# Seleccionar y preparar SOLO los archivos anteriores en Source Control.
git diff --cached --name-only
git diff --cached --check
if ($LASTEXITCODE -ne 0) { throw 'Corregir el diff antes del commit.' }
git commit -m "Add workspace-scoped student consistency pilot"
if ($LASTEXITCODE -ne 0) { throw 'Commit no completado.' }
```

Continuar con el respaldo/restauración, la migración única y la integración/push en el orden ya descrito. No repetir pruebas aprobadas sin cambios que las justifiquen. No cambiar el interruptor a true en esta publicación. Tras Ready, activar y guardar la opción únicamente dentro de BM Fuerza & Funcional para revisar el reporte; los demás espacios quedan bloqueados por el servidor aunque tengan su opción guardada como true.
