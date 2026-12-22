# Publicación manual de bienvenida y recuperación de ArezGES

Estado preparado el 22 de diciembre de 2026. Rama codex/arezges-access-recovery. Commits funcionales a9eea8c3 y 8e6acca6. El circuito con Resend y PostgreSQL aislado pasó. No repetir envíos para preparar esta publicación.

Ejecutar cada bloque en orden en PowerShell 7 desde VS Code. Los comandos de esta guía son para ejecución manual futura. Detenerse ante cualquier error. Requiere Git, Node, psql, pg_dump y pg_restore compatibles con la versión del servidor. No ejecutar simultáneamente con otra publicación o migración.

## 1. Revisar e integrar en una copia aislada

La integración local se prepara antes de tocar la base. El push queda para el paso 4.

~~~powershell
$ErrorActionPreference = 'Stop'
function Check-Native { if ($LASTEXITCODE -ne 0) { throw "El comando terminó con código $LASTEXITCODE" } }
Set-Location 'C:\bmcoach-local\.vercel\arezges-access-recovery'
git status --short --branch
if (git status --porcelain) { throw 'La rama tiene cambios pendientes' }
if ((git branch --show-current) -ne 'codex/arezges-access-recovery') { throw 'Rama incorrecta' }
$releaseTip = (git rev-parse HEAD).Trim()
git fetch origin
Check-Native
git log --oneline origin/main..$releaseTip
git diff --stat origin/main...$releaseTip
git worktree add -b codex/arezges-access-release 'C:\bmcoach-local\.vercel\arezges-access-release' origin/main
Check-Native
Set-Location 'C:\bmcoach-local\.vercel\arezges-access-release'
git merge --no-ff --no-edit $releaseTip
Check-Native
git diff --stat origin/main HEAD
git diff --name-only origin/main HEAD
git status --short --branch
~~~

Si la rama o carpeta release ya existe, revisar su estado y continuar desde ella solamente si corresponde a esta integración. No borrar trabajos previos. Si hay conflictos o cambios nuevos de main que afecten autenticación, detener la publicación y resolver/verificar localmente. Comparar el diff con los archivos de los commits funcionales y esta guía. No incluir otros trabajos.

Instalar las dependencias en esta copia antes de continuar. Si npm ci falla, detenerse.

~~~powershell
npm ci
Check-Native
node node_modules/prisma/build/index.js generate
Check-Native
~~~

## 2. Identificar la base y respaldarla

En Vercel, proyecto bm-training-app, comprobar el destino DATABASE_URL de Production y el origen de su integración Neon. En Neon, proyecto hidden-credit-96213075, rama production, copiar el endpoint DIRECTO y el nombre de base. Comparar su endpoint con la variable efectiva de Vercel, considerando que el pooler añade -pooler. El nombre de un archivo .env no prueba la identidad. Si Vercel oculta el valor, confirmar mediante metadatos de la integración; si no se puede demostrar la correspondencia, detenerse. No reemplazar DATABASE_URL.

Ingresar el URI directo desde Neon en el campo privado siguiente. No pegarlo como comando ni activar Start-Transcript. Elegir una carpeta privada fuera del repositorio para el respaldo, que contiene datos personales.

~~~powershell
foreach ($tool in @('psql','pg_dump','pg_restore')) { Get-Command $tool -ErrorAction Stop | Out-Null }
$secureUri = Read-Host 'URI directo de Neon Production (entrada privada)' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureUri)
try { $dbUri = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
$parsed = [Uri]$dbUri
$actualEndpoint = $parsed.Host -replace '-pooler(?=\.)',''
$expectedEndpoint = Read-Host 'Host directo confirmado en Neon production (sin usuario ni contraseña)'
if ($actualEndpoint -ne $expectedEndpoint -or $parsed.Host -match '-pooler\.') { throw 'Endpoint incorrecto o conexión pooler' }
$env:PGHOST = $parsed.Host
$env:PGPORT = if ($parsed.IsDefaultPort -or $parsed.Port -lt 1) { '5432' } else { [string]$parsed.Port }
$parts = $parsed.UserInfo.Split(':',2)
$env:PGUSER = [Uri]::UnescapeDataString($parts[0])
$env:PGPASSWORD = [Uri]::UnescapeDataString($parts[1])
$env:PGDATABASE = [Uri]::UnescapeDataString($parsed.AbsolutePath.TrimStart('/'))
$env:PGSSLMODE = 'verify-full'
$env:PGSSLROOTCERT = 'system'
$env:PGCONNECT_TIMEOUT = '15'
$env:DATABASE_URL = $dbUri
$dbUri = $null
$parsed = $null
$parts = $null
$secureUri.Dispose()
psql -X -v ON_ERROR_STOP=1 -c 'SELECT current_database(), current_user, current_setting(''server_version'');'
Check-Native
$backupDir = Read-Host 'Carpeta privada absoluta para el respaldo'
if (![IO.Path]::IsPathFullyQualified($backupDir)) { throw 'Usar una carpeta absoluta' }
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
$backup = Join-Path $backupDir ("arezges-before-recovery-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.dump')
pg_dump --format=custom --no-owner --no-acl --file=$backup
Check-Native
pg_restore --list $backup | Out-Null
Check-Native
Get-FileHash -LiteralPath $backup -Algorithm SHA256
~~~

Confirmar que current_database coincide con la base de la integración. Comprobar además en Neon que exista ventana de recuperación suficiente. El listado valida la estructura del dump; para comprobar restauración, restaurarlo en una base nueva aislada antes de continuar. Usar una segunda terminal con las variables PG* apuntando exclusivamente a esa base y ejecutar pg_restore --exit-on-error --no-owner --no-acl --dbname=NOMBRE_BASE_AISLADA RUTA_DUMP. Nunca restaurar encima de Production como parte de esta publicación.

## 3. Confirmar única migración pendiente y aplicarla

Se agregan recoveryEmail nullable con unicidad y dos tablas nuevas de tokens/límites. No se completa el correo desde las fichas ni se cambia ninguna contraseña. El código anterior sigue funcionando con este esquema.

El siguiente bloque comprueba nombres y checksums de todas las migraciones aplicadas. Rechaza migraciones fallidas, divergencias y cualquier pendiente adicional.

~~~powershell
$target = '20261222130000_student_password_recovery'
$rows = psql -X -A -t -v ON_ERROR_STOP=1 -c 'SELECT migration_name || ''|'' || checksum FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name;'
Check-Native
$failed = psql -X -A -t -v ON_ERROR_STOP=1 -c 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NULL AND rolled_back_at IS NULL;'
Check-Native
if ([int]$failed -ne 0) { throw 'Hay migraciones fallidas o incompletas' }
$local = @{}
Get-ChildItem prisma/migrations -Directory | ForEach-Object {
  $file = Join-Path $_.FullName 'migration.sql'
  $local[$_.Name] = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
}
$applied = @()
foreach ($row in $rows) {
  if (!$row.Trim()) { continue }
  $name,$checksum = $row.Split('|',2)
  if (!$local.ContainsKey($name) -or $local[$name] -ne $checksum) { throw "Divergencia en $name" }
  $applied += $name
}
$pending = @($local.Keys | Where-Object { $_ -notin $applied })
if ($pending.Count -ne 1 -or $pending[0] -ne $target) { throw 'La migración de recuperación no es la única pendiente' }
$sql = Resolve-Path "prisma/migrations/$target/migration.sql"
psql -X -v ON_ERROR_STOP=1 --single-transaction --file=$sql
Check-Native
# Registrar solamente después de que psql termine correctamente.
node node_modules/prisma/build/index.js migrate resolve --applied $target
Check-Native
psql -X -v ON_ERROR_STOP=1 -c 'SELECT migration_name, finished_at IS NOT NULL AS completed FROM "_prisma_migrations" WHERE migration_name = ''20261222130000_student_password_recovery'' AND rolled_back_at IS NULL;'
Check-Native
psql -X -v ON_ERROR_STOP=1 -c 'SELECT to_regclass(''public.student_recovery_tokens''), to_regclass(''public.student_recovery_limits'');'
Check-Native
~~~

Antes de este bloque instalar dependencias en la copia release con npm ci y ejecutar npx prisma generate. No copiar archivos .env de otra carpeta. Mantener DATABASE_URL del proceso apuntando al URI directo ya verificado. Nunca usar migrate deploy aquí, porque aplicaría todas las pendientes.

El SQL se ejecuta en una sola transacción. Si falla, no registrar como aplicado. Si el SQL termina pero falla migrate resolve, detener el push, comprobar las tablas/columna y completar solamente el registro de esa misma migración. No repetir el ALTER TABLE. No marcar una migración aplicada sin comprobar el esquema.

## 4. Variables, push y despliegue inicial desactivado

Antes del push, en Vercel → bm-training-app → Settings → Environment Variables → Production, guardar en este orden:

| Variable | Valor |
| --- | --- |
| STUDENT_RECOVERY_RESEND_API_KEY | Pegar la clave en el campo privado, marcarla Sensitive |
| STUDENT_RECOVERY_FROM | no-reply@notificaciones.arezges.com |
| STUDENT_RECOVERY_ORIGIN | https://app.arezges.com |
| STUDENT_RECOVERY_ENABLED | false |

El código arma el remitente ArezGES <no-reply@notificaciones.arezges.com>. Guardar solamente la dirección en FROM. Revisar overrides de equipo/proyecto y limitar estas variables a Production. No usar prefijos NEXT_PUBLIC. No confirmar un redeploy desde la pantalla de variables todavía.

Comprobar que el snapshot de main no cambió entre la integración y el push. Este push puede iniciar Production automáticamente.

~~~powershell
git status --short --branch
if (git status --porcelain) { throw 'La copia release tiene cambios pendientes' }
$previousMain = (git rev-parse origin/main).Trim()
git fetch origin
Check-Native
if ((git rev-parse origin/main).Trim() -ne $previousMain) { throw 'main cambió; reintegrar y revisar antes de publicar' }
git merge-base --is-ancestor origin/main HEAD
Check-Native
$publishedCommit = (git rev-parse HEAD).Trim()
git push origin HEAD:main
Check-Native
$remoteMain = ((git ls-remote origin refs/heads/main) -split '\s+')[0]
Check-Native
if ($remoteMain -ne $publishedCommit) { throw 'El commit remoto no coincide' }
$publishedCommit
~~~

No usar force push. No es necesario cambiar la rama main local, que puede contener otros trabajos. En Vercel comprobar Production, estado Ready, repositorio correcto y SHA exacto publishedCommit; comprobar que app.arezges.com apunta a ese despliegue. Si el build falla, conservar la versión estable y revisar el error.

## 5. Verificar, activar y comprobar

Con la función todavía desactivada, comprobar inicio general, sesiones activas, ambos formularios, Cambiar perfil, enlaces directos y que recuperación muestre indisponibilidad. Revisar ambas URLs públicas actuales.

~~~powershell
foreach ($path in @('/', '/admin/login', '/portal/login?mode=student', '/portal/recuperar-contrasena')) {
  $response = Invoke-WebRequest -Uri ("https://app.arezges.com" + $path)
  [pscustomobject]@{Path=$path;Status=$response.StatusCode}
}
~~~

Después, cambiar únicamente STUDENT_RECOVERY_ENABLED a true y crear un nuevo despliegue Production del mismo commit desde Vercel, opción Redeploy. Confirmar Ready y los dominios. Las variables se incorporan a despliegues nuevos; guardarlas no actualiza un despliegue ya activo.

Realizar una comprobación con cuenta de prueba autorizada en Production y su buzón, sin modificar alumnos reales. Vincular correo desde Seguridad, abrir el mensaje y confirmar con la misma cuenta. Solicitar recuperación, cambiar contraseña, comprobar nuevo acceso, revocación de sesiones y rechazo al reutilizar ambos enlaces. Revisar logs sin registrar tokens, correos ni contraseñas. La prueba real aislada ya pasó; esta comprobación confirma exclusivamente la configuración publicada.

Referencia de Vercel https://vercel.com/docs/environment-variables/managing-environment-variables

## 6. Desactivación de emergencia y limpieza

Cambiar STUDENT_RECOVERY_ENABLED a false y hacer Redeploy del mismo commit a Production. Confirmar Ready y la pantalla de indisponibilidad. El cambio de variable necesita ese despliegue para ser efectivo. Si se requiere cortar inmediatamente nuevos envíos, revocar en Resend la clave exclusiva de recuperación. Esto no bloquea por sí solo el consumo de enlaces ya enviados. Para interrumpir todo el flujo inmediatamente, usar Instant Rollback al despliegue estable anterior a esta integración, mientras se prepara el redeploy desactivado. Los despliegues antiguos conservan su configuración; no asumir que un rollback incorpora variables nuevas.

Conservar la columna y las tablas agregadas. No ejecutar migraciones inversas, ni restaurar el dump encima de datos posteriores. El rollback de código no recupera contraseñas anteriores ni sesiones revocadas.

Al terminar, tanto si se publica como si se interrumpe, limpiar las variables del proceso:

~~~powershell
foreach ($name in @('DATABASE_URL','PGHOST','PGPORT','PGUSER','PGPASSWORD','PGDATABASE','PGSSLMODE','PGSSLROOTCERT','PGCONNECT_TIMEOUT')) {
  [Environment]::SetEnvironmentVariable($name,$null,'Process')
}
~~~

Conservar el respaldo en almacenamiento privado con acceso limitado y su hash. No adjuntarlo a Git, chats ni logs públicos.
