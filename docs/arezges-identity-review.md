# ArezGES: revisión y unificación de identidad

## Base y alcance

Rama aislada `codex/arezges-identity-unified`, desde `origin/main` actualizado: `09575180`. La base ya incluye el rebranding y la optimización de arranque. Se conservan el splash, los accesos simplificados, el movimiento reducido, las funciones, las claves de almacenamiento, los permisos y los recursos Android. El directorio principal y sus cambios pendientes no se modificaron.

Las capturas aportadas se usaron como referencia; no se copiaron al repositorio sus conversaciones, enlaces de invitación ni otros datos privados. Las comparativas usan componentes y datos ficticios locales. Una captura por sí sola no identifica el commit servido ni permite atribuir toda diferencia a la caché.

## Diagnóstico de las seis referencias

| Referencia | Causa identificada y tratamiento |
| --- | --- |
| Alumno con logo horizontal | La composición oficial de la base usa `PlatformWordmark`, distinta de la alternativa símbolo + texto. Ahora toda cabecera autenticada usa A + nombre + subtítulo compartidos. El horizontal se conserva en accesos y página comercial. |
| Entrenador con A y texto cortado | La rama alternativa de personalización renderizaba nombre y subtítulo como texto; `nowrap`, `overflow:hidden` y `text-overflow:ellipsis` cortaban el lema. Se eliminó esa restricción del subtítulo y se permiten dos líneas, manteniendo la altura de la cabecera y los controles. |
| Configuración con «Dorado BM» | Etiqueta literal en `app/configuracion/page.tsx`. Se actualizó a «Dorado ArezGES» y el restablecimiento usa champán `#D7B36D`. Los colores explícitos guardados, incluido `#D4A72C`, no se convierten automáticamente. |
| Entrenador Chrome con horizontal | El logo horizontal y la alternativa de texto podían coexistir por composición y valores resueltos. La base ya estabilizaba algunos modos antiguos; este trabajo aplica la estructura nueva solicitada a todos los shells autenticados. No se implementó una recarga forzada de páginas abiertas, que podría perder borradores. |
| Alumno con «BM Training» | El resolver priorizaba `businessName` sin traducir valores predeterminados antiguos; el cliente trataba el nombre configurado de otra forma que el servidor. Se centralizó la traducción para presentación, también antes de generar invitaciones. No se reescribe ningún registro. |
| WhatsApp con «AresGES» y host antiguo | La plantilla ya decía ArezGES, pero recibía el nombre persistido del workspace. La lista exacta de valores heredados reconoce ahora ese error de escritura. El host se mantiene deliberadamente para no romper cuentas, invitaciones ni Android. Los metadatos Open Graph publican nombre e imagen oficiales. No se enviaron mensajes ni se usaron tokens reales. |

## Cambios concretos

- `AppBrandIdentity` es la presentación común de entrenador, alumno y Master. Usa directamente el símbolo SVG oficial; nombre Arez/GES separado por color y lema completo con G/E/S doradas. El subtítulo tiene 9–11 px, admite dos líneas y no se oculta con puntos suspensivos. Se conserva ranking, notificaciones y perfil del alumno.
- Los logos y nombres personalizados legítimos conservan su tratamiento. Ante un nombre antiguo ligado a un logo propio válido, se preserva la identidad ambigua en lugar de adivinar o sobrescribir la marca del entrenador. El propietario puede revisarla y elegir volver al logo oficial.
- El resolver de marca traduce únicamente coincidencias completas conocidas (`BM Training`, `ArezHub`, `AresGES`), sin reemplazar partes de nombres como «BM Training Norte». Cliente, servidor, cabeceras e invitaciones consumen la misma resolución. Las entradas no se mutan.
- Apariencia conserva permisos por plan, subida de logo y colores propios. La vista previa usa el mismo componente que las cabeceras. Restablecer el color y volver al logo oficial son acciones explícitas; el archivo de logo propio se conserva al cambiar de modo.
- Las invitaciones de alumnos/entrenadores, recuperaciones y URL Master usan el constructor compartido, conservando el origen anterior y los tokens. Los metadatos Open Graph añaden ArezGES, su lema y el símbolo oficial como imagen pública.
- Se incrementa la revisión del worker para renovar el shell público offline. No se cambian nombres de cachés ni se borran datos privados, sesiones o borradores.

## Referencias corregidas y conservadas

Corregidas: etiqueta Dorado BM, variantes visuales de las cabeceras, recorte del subtítulo, traducción de valores heredados en `businessName`, error exacto AresGES, vista previa y metadatos de contenido compartido.

Conservadas intencionalmente: `com.bmtraining.app`, namespace/clases Java, clave y configuración de firma, Firebase, URLs actuales, `MASTER_APP_URL`, cookies, eventos `bm:*`, claves `bm-*`, nombres de cachés y rutas de recursos compatibles. Los archivos gráficos con nombres anteriores siguen sirviendo recursos de ArezGES para no romper shells instalados. También se conservan la regla de ubicación histórica «salon bm training», migraciones anteriores y el default histórico del esquema Prisma; traducir su presentación evita una migración innecesaria.

La búsqueda de texto comercial en las superficies de ejecución no dejó literales antiguos fuera del resolver de compatibilidad y la regla histórica de ubicación. Esto no es un inventario de registros de Production: nombres privados, mensajes históricos y logos subidos por usuarios no se modificaron.

## Validación

- 43 comprobaciones relacionadas aprobadas: marca, arranque, accesos, PWA, correos y enlaces con tokens ficticios.
- 28 de 30 comprobaciones adicionales de invitaciones/aislamiento aprobadas. Dos aserciones de `portal-invitation-tenant-audit.test.ts` también fallan en la base anterior: forma textual de la consulta de login y forma textual del aislamiento de datos/borradores. Se reprodujeron allí y no se corrigieron funcionalidades ajenas.
- Siete anchos: 320, 360, 375, 390, 430, 768 y 1280 px, claro y oscuro. Tres accesos, tres cabeceras y marca propia ficticia. El lema se verifica completo, sin desbordamiento y en un máximo de dos líneas; ranking y notificaciones mantienen sus áreas de interacción.
- Dashboard con JavaScript/datos retardados: misma identidad antes y después de los ajustes heredados, skeletons y navegación visibles, sin repetición del splash al navegar o reanudar.
- Apariencia con datos ficticios: se conserva el azul guardado, el reset pasa a champán y el regreso al modo oficial no borra el logo subido. El guardado se realiza mediante el flujo existente; no convierte el nombre persistido antiguo de forma automática.
- Build web completo y `assembleDebug` Android correctos. Sin cambios de paquete, firma, Firebase, manifiesto, permisos ni versión Android respecto de la base. Los recursos nativos siguen siendo ArezGES; la actualización del lanzador requiere instalar una actualización Android.

Capturas antes/después, accesos, configuración y resultados en `docs/visuals/arezges-identity/`. Los controles de las cabeceras se renderizaron con iconografía real y acciones de prueba; no representan cuentas reales. La configuración y el Dashboard se comprobaron en la aplicación local con respuestas ficticias.

## Límites y pendientes

No hubo prueba física Android, envíos reales de WhatsApp/push/correo ni comprobación de la caché externa de WhatsApp. No se consultó ni modificó la base de Production. Las identidades privadas ambiguas requieren revisión de su propietario, no una conversión masiva.

El [plan del futuro dominio](arezges-domain-transition.md) detalla Android, PWA, sesiones, cookies, Digital Asset Links, notificaciones y enlaces vigentes. No se registró ni cambió ningún dominio.

No se hicieron push, merge, despliegues, migraciones ni publicaciones en Google Play.
