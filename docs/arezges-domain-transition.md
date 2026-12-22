# Futuro dominio de ArezGES: plan pendiente de autorización

## Estado actual

No se registró ningún dominio, cambió DNS, agregó redirección ni modificó una variable de entorno. `https://bm-training-app.vercel.app` sigue siendo la dirección operativa. Ese nombre técnico en una invitación no implica que la aplicación siga llamándose BM Training.

`lib/platform-public-url.ts` concentra el origen público actual y el constructor de enlaces. Las invitaciones y recuperaciones siguen usando el origen de su petición; Master conserva `MASTER_APP_URL`. Así se mantienen los enlaces locales, previews y enlaces existentes, sin cambiar su autoridad de forma silenciosa. Los tokens, rutas y vencimientos no cambian.

## Secuencia segura

1. **Elegir y autorizar el dominio.** Confirmar propiedad, DNS y HTTPS en el mismo proyecto Vercel, manteniendo el host actual activo. Vercel permite asociar dominios al proyecto; no conviene retirar el anterior durante la transición. [Configuración oficial de dominios](https://vercel.com/docs/domains/working-with-domains/add-a-domain).
2. **Validar en paralelo.** Probar los tres accesos, invitaciones antiguas y nuevas, recuperación, cookies, CSRF, pagos, notificaciones y descarga offline en ambos orígenes. Las nuevas URLs canónicas y la política del constructor compartido se activarán sólo tras esa validación. Revisar también `MASTER_APP_URL`, metadatos y enlaces de la página comercial, sin cambiar secretos ni el remitente de correo sin necesidad.
3. **Preparar Android.** Mantener `com.bmtraining.app`, la ficha, Firebase y la firma. Coordinar `server.url` del contenedor, el host interno de `MainActivity` y los validadores de navegación. Durante la convivencia, autorizar sólo los dos hosts concretos, nunca comodines. El manifest actual no declara App Links web verificados; incorporarlos sería una tarea posterior autorizada.
4. **Asociar los enlaces, si se aprueba.** Publicar `/.well-known/assetlinks.json` por HTTPS para cada host y declarar los filtros correspondientes en Android. Usar el certificado de firma de la aplicación distribuida por Play App Signing, que puede diferir de la clave de subida. Probar invitaciones y notificaciones en la versión instalada. [Asociación de sitios y certificados en Android](https://developer.android.com/training/app-links/configure-assetlinks).
5. **Acompañar sesiones, PWA y offline.** Un nuevo dominio es otro origen: cookies, service workers, almacenamiento y la ventana instalada no se trasladan por renombrar la aplicación. Conservar el origen anterior y acordar una reautenticación normal con las mismas cuentas para el nuevo. No copiar cookies ni credenciales entre dominios y no vaciar borradores. [Arquitectura PWA y origen](https://web.dev/learn/pwa/architecture), [ámbito de las cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies).
6. **Publicar por etapas y conservar retorno.** Actualizar Android firmado y los enlaces nuevos cuando ambos hosts estén probados. Mantener disponibles los enlaces antiguos y las versiones instaladas. Las redirecciones, si se desean, requerirán una aprobación separada y pruebas de método, rutas y parámetros; no deben romper POST, reset ni invitaciones vigentes.

## Puntos de control

| Superficie | Validación necesaria antes del cambio |
| --- | --- |
| Android instalado | Host permitido, sesión tras actualizar, certificado correcto y mismo paquete. |
| PWA entrenador/alumno/Master | Instalaciones actuales siguen abriendo su origen; comprobar nuevo manifest, scope y experiencia de instalación. No prometer migración automática entre orígenes. |
| Usuarios y sesiones | Misma base y cuentas; los datos de sesión del host antiguo no se comparten automáticamente con otro dominio. |
| Invitaciones y reset | Mantener vigencia y acceso de URLs antiguas, sin generar nuevos tokens para hacer un cambio comercial. |
| Push web | Verificar permiso y suscripción en el nuevo origen; mantener las suscripciones antiguas mientras sigan en uso. |
| Push Android | Conservar el proyecto/configuración Firebase; probar la navegación interna y los enlaces de los mensajes. |
| Offline y borradores | Mantener almacenamiento del origen anterior y explicar la transición; no borrarlo mediante actualizaciones del worker. |
| Open Graph y contenido compartido | Nombre, descripción e imagen pública ArezGES. Probar nuevas previsualizaciones; los mensajes ya enviados no se modifican desde la aplicación. |

No se ejecutó ninguno de los pasos de transición en este trabajo.
