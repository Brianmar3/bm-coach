# Recuperación de contraseña del alumno

## Cómo funciona

En **Perfil → Seguridad → Correo de recuperación**, el alumno ingresa una dirección y su contraseña actual. Abre el enlace de verificación y confirma con una sesión de esa misma cuenta. Si abre el correo en otro navegador, primero inicia sesión allí y vuelve a abrir el enlace original. El correo anterior sigue vigente hasta confirmar el nuevo. La dirección verificada es única en toda la plataforma y se guarda aparte del correo de contacto. Las cuentas existentes comienzan sin correo de recuperación. El entrenador puede seguir restableciendo el acceso manualmente.

En **Acceso alumno → Olvidé mi contraseña**, la respuesta pública es la misma para direcciones verificadas, desconocidas o limitadas por correo. El envío ocurre después de la respuesta. El mensaje confirma la solicitud y deja explícito que el envío es condicional. Si el remitente falta o el servicio está deshabilitado, la página explica que la recuperación está indisponible.

Los enlaces vencen a los 30 minutos. Solo una confirmación puede consumirlos. El servidor conserva sus hashes y revoca las sesiones y demás enlaces vigentes al restablecer la contraseña. Una contraseña cambiada desde el portal o mediante el flujo manual invalida enlaces anteriores. El token va en el fragmento de la URL, fuera de la solicitud de navegación inicial. Los límites persistentes por hora son 20 solicitudes de envío y 20 de confirmación por IP en Vercel, 3 envíos por dirección y propósito, y 5 solicitudes de vinculación por cuenta. El entorno sin IP confiable usa un límite compartido. Los intentos no bloquean la cuenta del alumno.

## Configurar Resend

1. En **Domains**, agregá un subdominio transaccional, por ejemplo `notificaciones.arezges.com`. En el proveedor DNS, agregá los registros de envío que Resend muestra y esperá a que figure **Verified**. Conservá el DNS de la web.
2. Desactivá **Click Tracking** para el dominio de recuperación. El enlace debe abrir directamente en ArezGES. En **API Keys**, creá una clave **Sending access** limitada a ese dominio.
3. Agregá estas variables de servidor en el entorno de prueba autorizado. Repetí la configuración en Production únicamente cuando apruebes la publicación.

| Variable | Valor |
| --- | --- |
| `STUDENT_RECOVERY_ENABLED` | `true` cuando la migración y el remitente estén listos |
| `STUDENT_RECOVERY_RESEND_API_KEY` | Clave de envío de Resend, marcada como sensible |
| `STUDENT_RECOVERY_FROM` | `cuentas@notificaciones.arezges.com`, o la dirección elegida del dominio verificado |
| `STUDENT_RECOVERY_ORIGIN` | Origen HTTPS de la prueba. En Production, `https://app.arezges.com` |

[Configurar dominios en Resend](https://resend.com/docs/dashboard/domains/introduction) · [Permisos de claves de Resend](https://resend.com/docs/dashboard/api-keys/permissions)

Aplicá la migración `20261222130000_student_password_recovery` primero sobre una base aislada. Usá una cuenta y bandeja de prueba que controles. Verificá la vinculación, el reemplazo de correo, el rechazo de un correo ya vinculado, la recuperación, el rechazo al reutilizar el enlace y la revocación de la sesión anterior. Comprobá también un correo inexistente, un enlace vencido y los límites. Si apuntás a un Preview protegido, los dispositivos que abran el correo necesitan acceso a ese Preview.

## Probar la bienvenida por USB en Android

1. Desde la copia local de la rama, arrancá Next.js en el puerto 4176. Para probar únicamente la pantalla de bienvenida podés usar la URL de base de datos de prueba que se indica abajo. Para comprobar inicios y cierres de sesión reales, usá una base aislada con cuentas ficticias.
2. Conectá el Android por USB, activá **Depuración USB** y aceptá la autorización del equipo en el teléfono. Desde PowerShell, ejecutá `adb reverse tcp:4176 tcp:4176` (o usá el ejecutable de Platform Tools indicado abajo).
3. En Chrome del teléfono, ingresá a `http://127.0.0.1:4176/`. En una pestaña privada verificá la primera entrada. Elegí un perfil, volvé al inicio para comprobar la preferencia y usá **Cambiar perfil**. Probá también `/admin/login` y `/portal/login?mode=student` directamente.
4. Con cuentas ficticias, al iniciar sesión volvé a `/` para comprobar el ingreso directo al panel, y verificá que al cerrar sesión se muestre el formulario correspondiente.

```powershell
$env:DATABASE_URL = 'postgresql://fixture:fixture@127.0.0.1:1/arezges_fixture'
$env:STUDENT_RECOVERY_ENABLED = 'false'
npm run dev -- --hostname 127.0.0.1 --port 4176
```

Desde otra terminal:

```powershell
$adb = 'C:\bmcoach-local\bm-training-capacitor\.tools\android-sdk\platform-tools\adb.exe'
& $adb devices
& $adb reverse tcp:4176 tcp:4176
```

La app instalada desde Google Play sigue abriendo el dominio de producción en su ruta de acceso directo. La prueba por USB usa Chrome para ver la versión local, sin reemplazar la app instalada.
