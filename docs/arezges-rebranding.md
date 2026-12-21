# ArezGES: identidad web y Android

## Alcance

Rama `codex/arezges-rebranding`, basada en `origin/main` (`3eb66df3`), que ya incluye los accesos simplificados del rebranding anterior. El directorio principal y los otros worktrees no se modificaron.

- Recursos oficiales del kit en `public/brand/arezges`, sin modificar los SVG. Variante oscura y clara según el tema; símbolo A original. El kit proporciona un dorado más oscuro para mejorar el contraste en la variante clara.
- Marca compartida en accesos, cabeceras, Master, invitaciones, correos, comprobantes, avisos, errores, PWA y página comercial. Se mantienen los logos, nombres y colores propios de los espacios.
- Los nombres anteriores guardados como valores predeterminados se traducen sólo al mostrarlos. No se reescriben registros ni se cambia el esquema de Prisma.
- Los recursos gráficos con URLs antiguas se conservan como aliases visuales con la marca nueva, para no romper shells instalados. Se preservan rutas, identidades PWA, almacenamiento, dominios y canales de notificación.
- Splash de un segundo con el símbolo A; se conserva el arranque nativo negro sin segunda presentación estática y el movimiento reducido.
- Íconos Android de todas las densidades, capa adaptativa dentro del área segura y silueta de notificación. Nombre visible ArezGES; paquete `com.bmtraining.app`, configuración de firma, Firebase y servidor remoto conservados.
- Imágenes ilustrativas de versiones anteriores en la página comercial: se reemplazó únicamente la marca de sus cabeceras con el SVG oficial. Su contenido ilustrativo no representa una captura actual de datos reales.

`scripts/build-arezges-assets.mjs` permite regenerar tamaños web y Android desde los SVG del kit, sin añadir dependencias al proyecto.

## Validación

- Build web de producción correcto.
- `assembleDebug` correcto; APK inspeccionado: paquete `com.bmtraining.app`, etiqueta ArezGES, versión 8.0 / código 8. No se generó ni publicó un release firmado.
- Pruebas relacionadas: identidad y marcas propias, accesos, manifests, notificaciones, correos, invitaciones, Command y ciclo de vida del splash. Las comprobaciones afectadas por el nuevo SVG y el favicon se actualizaron.
- Siete fallos de pruebas existentes se reproducen también en la base anterior; no se modificó su funcionalidad para resolverlos:
  - `student-portal-logo-branding.test.ts`: tres comprobaciones de estructura del portal/cabecera y notificaciones.
  - `workspace-branding.test.ts`: tres comprobaciones de estructura del portal, actualización de sesión y listado Master.
  - `workspace-student-identity-logo.test.ts`: una comprobación de la forma exacta de la consulta de credenciales.
- Chromium local, anchos 320, 390 y 1280: tres accesos, ambos temas, logo transparente, título único, botón champán, contraseña visible/oculta, ausencia de desbordamiento y cierre del splash. Cabeceras renderizadas desde los componentes reales con datos ficticios y controles de prueba, sin consultar cuentas ni bases reales.
- Capturas en `docs/visuals/arezges`. No hubo prueba física de Android, actualización sobre una instalación real, autenticación con cuentas reales, envío de push/correos ni publicación en Google Play.

## Publicación pendiente de autorización

1. Integrar el commit revisado y desplegar la web y la página comercial en sus destinos existentes. No requiere migraciones ni nuevas variables.
2. Para Android, elegir un `versionCode` superior al último publicado en Play; sincronizar y generar el release usando la configuración y clave originales. La compilación de prueba conserva el código 8 de la base y no se debe subir como actualización sin comprobar el código publicado.
3. Distribuir en la misma ficha de Google Play, comprobar la actualización sobre una instalación existente, cuentas persistidas, splash, ícono y push. La coincidencia con la firma registrada en Play debe verificarse durante ese release; este trabajo no accedió ni cambió la clave de producción.

No se hizo push, merge, despliegue, migración ni publicación.
