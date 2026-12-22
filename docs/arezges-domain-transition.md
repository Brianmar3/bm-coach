# Transición al dominio oficial de ArezGES

La rama se basa en `origin/main` en `59d4f2a3`. El dominio oficial es [app.arezges.com](https://app.arezges.com). El host anterior sigue atendiendo las mismas rutas.

## Alcance

- Las nuevas invitaciones de alumnos y entrenadores, incluida su copia para WhatsApp, los enlaces de recuperación, el acceso compartido con credenciales temporales y los correos Master apuntan al dominio oficial al generarse desde cualquiera de los dos hosts de Production. Preview y desarrollo conservan su origen. Las rutas, tokens y vencimientos de invitaciones ya enviadas siguen siendo los mismos.
- Open Graph usa el dominio oficial para sus imágenes. Los tres manifiestos mantienen sus IDs, alcance y URLs de inicio relativos. Cada PWA conserva la identidad de instalación en su origen.
- Los destinos de push y navegación interna siguen siendo rutas relativas. El navegador, la PWA y Android resuelven cada destino en su propio origen. Así, una notificación en una instalación antigua puede abrir la pantalla correspondiente usando la sesión existente.
- Las cookies son de cada host. La app verifica el origen de las operaciones frente al host que recibe la petición y las APIs permanecen en el mismo origen. Cambiar de dominio puede requerir iniciar sesión con la misma cuenta y volver a conceder permiso para push web. Service workers, registros offline y borradores quedan ligados a su origen. [Arquitectura PWA](https://web.dev/learn/pwa/architecture) y [ámbito de cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies).
- La futura compilación de Capacitor inicia en `app.arezges.com`. El splash y las descargas reconocen exclusivamente los dos hosts HTTPS previstos. El APK ya publicado sigue iniciando desde su propio host anterior. Conservamos paquete `com.bmtraining.app`, firma y configuración Firebase.
- Los dos servidores publican el mismo `assetlinks.json` del repositorio para `com.bmtraining.app`. El manifiesto fuente sólo declara el filtro de lanzamiento y no tiene un filtro web `autoVerify`. Los enlaces compartidos pueden abrirse en el navegador. Para abrirlos directamente en la app se requiere comprobar el certificado de **firma de aplicación** de Play Console, declarar filtros HTTPS y validar el enrutamiento de arranque en frío y en caliente antes de activar ese comportamiento. [Digital Asset Links y App Links](https://developer.android.com/training/app-links/configure-assetlinks).

## Publicación por etapas

1. En Vercel, proyecto **bm-training-app → Settings → Environment Variables → Production**, ajustar **`MASTER_APP_URL=https://app.arezges.com`**. La CLI confirmó que existe como Secret, sin descargar ni leer su valor. Es la única variable de dominio que hay que alinear. Si todavía contiene el host anterior, el código nuevo también lo normaliza. Mantener el estado de `MASTER_EMAIL_ENABLED` y la configuración de remitente y servicios. Vercel aplica los cambios a nuevos despliegues. [Variables de Vercel](https://vercel.com/docs/environment-variables/managing-environment-variables).
2. Tras autorizar el despliegue web, conservar ambos hosts en el mismo proyecto y probar los tres accesos con cuentas autorizadas, invitaciones nuevas y anteriores, recuperación, push y dos espacios distintos. Revisar una PWA instalada y la app Android publicada en el host anterior. Si falla la web, volver al despliegue anterior conservando ambos dominios. Mantener el host anterior accesible para invitaciones y sesiones vigentes.
3. Para la futura versión Android, verificar la huella de Play, elegir un `versionCode` superior al último publicado y generar el AAB con la misma configuración de firma. Usar el canal interno para probar la actualización, las descargas, los destinos de notificación, la reautenticación y los datos offline antes de promoverla. Coordinar App Links como cambio separado.

## Evidencia

- Build web de producción completo. Pasaron 55 pruebas de regresión y siete pruebas HTTP del build local. Se comprobó el rechazo de peticiones de login desde otro origen y el alcance por host de las cookies de entrenador y Master.
- Compilación `assembleDebug` correcta. El APK local declara ArezGES, paquete `com.bmtraining.app` y `app.arezges.com` en la configuración empaquetada. Se conservó el código 12 de la base en este APK de prueba.
- En ambos dominios públicos, los tres accesos y los tres manifiestos devolvieron HTTP 200. Las rutas privadas de entrenador y Master redirigieron al acceso del mismo host y el endpoint de branding del alumno devolvió 401 sin sesión. La asociación pública devolvió JSON y coincidió con la versión del repositorio en los dos hosts.
- Las comprobaciones de acceso e aislamiento se realizaron con datos ficticios y rutas públicas. La sesión real desde el nuevo dominio fue comprobada por el usuario. Queda pendiente la prueba con las tres cuentas reales y una instalación física de Play durante la publicación autorizada.
