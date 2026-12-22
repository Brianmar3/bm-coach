# ArezGES: cabecera estable y arranque Android

## Base y diagnóstico

Rama `codex/arezges-startup-native`, desde `origin/main` actualizado (`65c8ba6d`). Ese commit ya incorpora la identidad ArezGES y el kit oficial; no se duplicó el rebranding ni se modificaron los trabajos pendientes del directorio principal.

Referencia `1000358396.mp4`, de aproximadamente 8,8 segundos, revisada visualmente:

- 0 s: el lanzador conserva BM Training y el ícono BM.
- Aproximadamente 0,8–3,3 s: presentación nativa del ícono antiguo.
- Aproximadamente 4,2 s: pantalla negra antes de la presentación web.
- 5–5,8 s: aparece el símbolo A web, la cabecera horizontal y los skeletons.
- Desde aproximadamente 6,7 s: al llegar los ajustes cambia a símbolo separado y texto, perdiendo los colores del logotipo.

Estos intervalos describen la grabación, no una medición de latencia de Production. El video no permite separar red, autenticación, base de datos y descarga de JavaScript.

La cabecera cambiaba porque los modos antiguos `WHITE`/`ACCENT` elegían otra composición tras cargar los ajustes. Además, el contenido inicial estaba oculto por CSS hasta la hidratación y la animación esperaba el código cliente y otra carga de imagen.

## Cambios

- La identidad de plataforma usa siempre el mismo logotipo horizontal oficial, incluidos los modos antiguos de blanco/color. Se conservan los casos de logo propio y nombres de otros espacios; no se reescriben preferencias guardadas.
- Mayor tamaño y proporciones originales; variantes oficiales clara y oscura con las iniciales doradas del subtítulo. Master comparte el tratamiento temático y mantiene una cabecera de 72 px.
- El símbolo A del arranque está embebido como el mismo SVG oficial, sin alterar sus bytes, geometría o colores. La animación CSS comienza con la presentación del documento y dura un segundo; conserva el reflejo y la iluminación sutil, con fondo negro y símbolo centrado.
- El bootstrap temprano termina la presentación antes de la hidratación cuando corresponde. El HTML inicial autorizado y los skeletons ya no esperan ocultos al código cliente. No se agregan esperas artificiales ni se elimina ninguna validación de sesión.
- La hidratación tardía, navegación y reanudación no reinician el splash. Movimiento reducido elimina la presentación animada desde el primer render.
- La revisión del service worker se incrementa para renovar el shell público offline con el nuevo arranque. No se cambian nombres de cachés ni se borran registros o datos offline de usuarios.
- Android conserva la cobertura nativa negra hasta el primer contenido del host real, ignorando commits iniciales de `about:blank` o assets locales. Mantiene la salida inmediata y el respaldo de errores existentes.

Los recursos nativos ArezGES ya estaban en la base y se verificaron dentro de la nueva compilación. El nombre/ícono que muestra el teléfono se actualizan al instalar una actualización nativa; Vercel no puede cambiar el lanzador de un APK ya instalado.

## Comprobaciones

- 26 pruebas relacionadas aprobadas: arte oficial, bootstrap anterior a hidratación, finalización/limpieza, movimiento reducido, hidratación tardía, cabecera estable para los tres modos anteriores, marcas propias, accesos y PWA. También pasó la regresión específica de cabeceras de `workspace-branding.test.ts`.
- Tras actualizar la revisión del worker, pasaron las nueve comprobaciones de marca y PWA Master, incluida la separación de destinos y acceso privado.
- Build web completo correcto. Se conservan los siete fallos históricos documentados en el rebranding anterior; no se repitió esa batería ni se corrigieron funciones ajenas.
- Chromium local: tres accesos y cabeceras en 320, 390 y 1280 px, temas claro/oscuro; sin desbordamiento.
- Dashboard real con respuestas ficticias locales y JavaScript deliberadamente retenido: cabecera, navegación y skeletons visibles al acabar el splash, antes de hidratar. Los ajustes `WHITE` y `ACCENT` no cambian el archivo, posición ni dimensiones de la cabecera. Las posiciones de cabecera y navegación se conservan al cargar los datos.
- Navegación a Alumnos y regreso, más suspensión/reactivación de la página: una sola animación por documento. Sin errores de ejecución en ese escenario. El acceso sin sesión sigue redirigiendo al login.
- Cabeceras de alumno/Master renderizadas desde sus componentes reales con datos ficticios; no se ejercitaron cuentas reales ni se consultó Production.
- `assembleDebug` y `bundleRelease` correctos. El AAB de revisión se generó **sin firmar** mediante un script temporal de compilación; la configuración original de firma no se cambió y la clave de producción no se utilizó.
- APK inspeccionado: `com.bmtraining.app`, nombre ArezGES, versión 8.4 / código 12. Se mantienen Firebase, permisos, canales, ícono adaptativo/redondo, silueta de notificación y recursos por densidad. El manifest del AAB está presente y no contiene bloques de firma.
- No había dispositivos ADB autorizados. No se probó físicamente en Android, ni la actualización instalada, ni el envío de notificaciones. La grabación entregada corresponde al navegador, no al teléfono.

Capturas, resultados resumidos y grabación: `docs/visuals/arezges-startup/`.

Artefactos locales de compilación, excluidos del commit:

- APK de prueba: `bm-training-capacitor/android/app/build/outputs/apk/debug/app-debug.apk`.
- AAB sin firmar: `bm-training-capacitor/android/app/build/outputs/bundle/release/app-release-unsigned.aab`.

## Futura actualización firmada

Se preparó `versionCode 12` / `versionName 8.4`, superior al código 11 encontrado en la configuración local existente. **No se pudo consultar el último código en Google Play.** Antes de firmar/publicar, comprobar todos los tracks de Play: el código nuevo debe ser mayor que el máximo ya utilizado; si ese máximo es 12 o superior, usar `máximo + 1` y recompilar.

Tras autorización y comprobación del código, sincronizar el contenedor y ejecutar `gradlew.bat bundleRelease` con el entorno de firma original. Ese comando usa la configuración release original; no utilizar el script temporal sin firma de esta revisión. Comprobar el certificado contra el upload key de la ficha existente y probar una actualización en un dispositivo sin borrar datos antes de distribuirla.

Se conserva `com.bmtraining.app`, la ruta y alias de la clave de publicación, las URLs y las cuentas existentes. No se requiere nueva ficha ni migración. No se hizo push, merge, despliegue ni publicación.
