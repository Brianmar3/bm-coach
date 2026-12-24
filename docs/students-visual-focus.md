# Alumnos: ajuste visual focalizado

Rama: codex/students-visual-focus. Worktree: C:\bmcoach-local\.vercel\students-visual-focus. Base origin/main: 093bb6fb.

## Cambios

- Listado: buscador/filtros sticky bajo la cabecera global, filas y encabezados de tabla con espaciado y contraste más claros; tarjetas móviles compactas con las mismas acciones. No se cambian filtros, búsqueda, selección múltiple ni cálculos.
- Ficha: cabecera con cierre accesible durante el desplazamiento, acciones frecuentes antes de los datos, información organizada en una cuadrícula compacta y acciones finales con área táctil suficiente.
- Causa del error móvil: el overlay original usaba z-50, inferior al z-index 80 de la navegación fija. La ficha no reservaba su espacio y su cola podía quedar interceptada por ella. El padding de la página no protege un overlay fijo.
- Solución: overlay modal a z-index 90, altura 100dvh (fallback 100vh), un único contenedor de desplazamiento para la ficha y padding de safe area. La navegación sigue intacta detrás del modal; el cierre permanece visible. No se sumó una altura arbitraria equivalente a la barra.

## Archivos

- app/alumnos/page.tsx: clases de presentación y traslado del grupo existente de accesos rápidos, sin duplicarlo.
- app/alumnos/students-visual.module.css: estilos aislados del listado y de la ficha.
- docs/students-visual-focus.md: este informe.

## Validación

- Revisados ambos videos suministrados (móvil y escritorio), con muestras repartidas por su duración.
- Comparación AST contra la base: todas las vinculaciones de eventos JSX y llamadas fetch del archivo permanecen iguales. APIs, permisos, pagos, asistencias y constancia sin modificaciones.
- Prueba local del marcado real de StudentDetail y KeyboardDialog, con tarjetas de contenido ficticio para reproducir una ficha larga, y la misma navegación fija a z-index 80. No se conectó producción.
- 390×740: botón de 44 px completamente visible, borde inferior a 722.9 px; pulsación ejecutada y confirmada mediante estado del fixture.
- 320×568: borde inferior a 547.7 px; pulsación confirmada. Sin desbordamiento horizontal.
- Revisión visual de la ficha en escritorio 1440 px y tema claro; móvil en oscuro. Las variables de tema y marca se conservan.
- Lint focalizado detecta un error preexistente en app/alumnos/page.tsx (setActiveSection dentro de useEffect; react-hooks/set-state-in-effect). El efecto no cambió; no se corrigió ni suprimió para evitar alterar lógica ajena al ajuste.
- Build final y TypeScript: resultado en .vercel/build-verified.log.
- git diff --check sin errores.

## Límites

No hubo prueba física en Android: se requiere una comprobación rápida del safe area real y del teclado en el dispositivo antes de publicar. La verificación de pulsación fue en navegador con viewport reducido y navegación fija realista. Las subsecciones de la ficha en el fixture usan contenido ficticio y no se volvieron a probar sus operaciones de negocio. El listado recibe estilos locales; no se hizo una prueba de extremo a extremo de búsqueda con cuentas reales.

No se agrega un estado financiero inferido desde el vencimiento: se conserva la información existente (cuota, fecha y estado del alumno), sin inventar una situación de pago ni consultar APIs nuevas. No se introdujeron dependencias ni migraciones.

Capturas locales fuera del commit: .vercel/student-last-button.jpg y .vercel/student-desktop.jpg.

Pruebas focalizadas existentes de student-quick-panels: 8/8 aprobadas, incluidos accesos e aislamiento entre workspaces.
Build definitivo aprobado: compilación, TypeScript y generación de las 87 páginas completadas. next.config.ts restaurado; no se incluye en el commit.
