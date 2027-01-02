# Editor de rutinas Premium 2.0

Base: `origin/main` actualizado en `bd9290e9`. Rama: `codex/routine-editor-premium-v2`. Worktree: `C:\bmcoach-local\.vercel\routine-editor-premium-v2`.

## Cambios

1. Días compactos sin contadores ni nombres automáticos duplicados. El menú de cada día reúne edición del nombre/objetivo, duplicación, movimientos y eliminación segura. Se retiró el desplegable central redundante. Se conserva el arrastre y la alternativa por teclado.
2. Bibliotecas de ejercicios y bloques con una presentación compartida, buscador y pestañas fuera del listado desplazable, iconos de la aplicación y miniaturas únicamente cuando el catálogo ofrece un recurso válido. Las tarjetas permiten arrastrar copias; sus botones no inician arrastre. Los bloques conservan previsualización, favoritos, recientes y filtros existentes.
3. Móvil: navegación general y acción flotante ocultas sólo mientras está montado el editor; selector horizontal que mantiene visible el día elegido; datos del día y entrada en calor desplegables; bloques compactos y ejercicios con resumen de parámetros y edición individual. «Listo» cierra la edición sin publicar cambios.
4. Barra inferior con Deshacer, Vista previa, Resumen, Más y Guardar rutina. Rehacer, datos/asignación, PDF guardado y revisión permanecen accesibles. El guardado usa los mismos intents existentes; no activa una rutina por sí mismo. La interfaz diferencia copia local de confirmación del servidor.
5. Selección múltiple de ejercicios conservada entre búsquedas/pestañas. Las respuestas se resuelven antes de una única inserción ordenada y un único cambio de historial. Un fallo no incorpora parcialmente la selección. Se cancelan solicitudes al cerrar y se limita la doble pulsación. Las actualizaciones tardías de ejercicios utilizan el borrador vigente y comprueban que el bloque siga existiendo.
6. Atrás utiliza las capas de navegación ya existentes para cerrar biblioteca, vista, menú o confirmación antes de salir. Se conservan la advertencia de cambios pendientes y la restauración del borrador. La barra se oculta al detectar teclado, incluyendo el comportamiento `adjustResize` de Android, y respeta áreas seguras.

No se modificaron rutas API, esquema de base de datos, permisos, asignación en servidor, entrenamiento, registros históricos, generador PDF ni código nativo Android. No hay dependencias nuevas, migraciones o variables de entorno nuevas.

## Validación

| Área | Resultado |
| --- | --- |
| Componentes React reales en JSDOM | 9 pruebas: selección ordenada, conservación entre pestañas, doble pulsación, fallo/reintento sin inserción parcial, cancelación ante red lenta, teclado/restauración, menú de días, arrastre sin activar botones, previsualización y bloqueo de inserción pendiente. |
| Regresión focalizada | 91 pruebas: 90 aprobadas y 1 fallo preexistente de comprobación textual («Nueva rutina abre el selector de origen…»), reproducido contra las fuentes de `origin/main`. Incluye guardado/historial, copias independientes, reordenamiento, validación, revisión, números y ambos PDF. |
| PostgreSQL 18.6 local real | 18 escenarios aprobados, cada uno con guardado, desconexión, reapertura y un segundo guardado. Días vacíos/con contenido; primero/intermedio/último; rutinas activas/asignadas con sesiones, sólo registro de bloque, ejercicio/series o comentario. 3 rechazos adicionales correctos: otro workspace, cero días y revisión vencida. |
| Historial y aislamiento | Comparación íntegra de sesiones, registros de bloque/ejercicio, series, comentarios y referencias antes/después, sin cambios. Comparación de todos los clientes y todas las demás rutinas, incluidas asignaciones y versiones, sin cambios. Base desechable en `127.0.0.1:55483`, sin conexiones ni datos de producción. |
| ESLint de archivos modificados | Sin errores ni advertencias. |
| ESLint general | 52 errores y 5 advertencias preexistentes. Se excluyen únicamente los artefactos locales de ensayo `.vercel/**`. |
| TypeScript general | 59 diagnósticos preexistentes, comparados con la base normalizando ubicaciones. Ningún diagnóstico nuevo de los componentes o la página modificados. |
| Build de producción Next/Turbopack | Correcto. Para los recursos locales se usó temporalmente un trabajador y la raíz explícita del worktree; `next.config.ts` se restaura al terminar. No se publica configuración de ensayo. |

Las pruebas antiguas del selector basadas en su texto y formato de código se sustituyeron por pruebas del componente real que comprueban previsualización, filtros, Enter y botones deshabilitados. Se conservaron las comprobaciones restantes de copias, guardado y límites.

Comandos principales: `node --test tests/routine-editor-v2-ui.test.cjs`, regresión focalizada mediante `node --test --experimental-strip-types`, `node tests/routine-day-removal-postgres.mjs` con conexión local explícita, ESLint, `tsc --noEmit` y build Next.

## Revisión en navegador

Se montaron los componentes reales del editor y sus estilos con rutinas ficticias. La sesión y los servicios HTTP de la revisión visual son de ensayo; el guardado real en PostgreSQL se verificó por separado mediante los manejadores reales PUT/GET y Prisma.

- Escritorio 1600 × 1000: tres columnas, bibliotecas, incorporación real por arrastre de tarjeta de ejercicio y de bloque, orden de inserción, botones alternativos y Deshacer/Rehacer. La selección de dos ejercicios se incorporó como un único cambio y se deshizo/rehízo conjuntamente.
- Tablet 820 × 1180, tema claro y acento azul: ocho días y quince ejercicios por bloque; campos y días sin desplazamiento horizontal de página.
- Móvil 390 × 844 y pantalla pequeña 320 × 740: selector horizontal, ocultación de navegación general, barra propia, ejercicios compactos/expandidos, cambio de serie conservado tras «Listo» y reapertura, selección múltiple, datos/asignación y revisión.
- Vista previa y resumen muestran cambios aún sin guardar. Atrás cierra estas vistas y mantiene el borrador; salir con cambios pendientes presenta las opciones de continuar, descartar o guardar.
- Se generaron y descargaron desde el editor la planilla y el PDF detallado tras incorporar un bloque. Las pruebas del generador comprueban sus formatos y contenido. No se cambió su diseño ni el puente de archivos.

## Capturas

| Pantalla | Antes | Después |
| --- | --- | --- |
| Editor de escritorio | [Captura aportada del editor publicado](visuals/routine-editor-v2/antes-escritorio.png) | [Editor de escritorio](visuals/routine-editor-v2/editor-escritorio-oscuro.jpg) |
| Editor móvil | [Versión anterior](visuals/routine-editor/editor-movil-oscuro.jpg) | [Editor inmersivo y ejercicios compactos](visuals/routine-editor-v2/editor-movil-compacto.jpg) |

Más evidencia: [ejercicio expandido](visuals/routine-editor-v2/ejercicio-movil-expandido.jpg), [ejercicios en escritorio](visuals/routine-editor-v2/biblioteca-ejercicios-escritorio.jpg), [ejercicios en móvil](visuals/routine-editor-v2/biblioteca-ejercicios-movil.jpg), [bloques en escritorio](visuals/routine-editor-v2/biblioteca-bloques-escritorio.jpg), [bloques en móvil](visuals/routine-editor-v2/biblioteca-bloques-movil.jpg), [vista previa](visuals/routine-editor-v2/vista-previa-movil.jpg), [resumen](visuals/routine-editor-v2/resumen-movil.jpg), [tablet clara](visuals/routine-editor-v2/editor-tablet-claro.jpg), [pantalla pequeña clara](visuals/routine-editor-v2/editor-movil-pequeno-claro.jpg).

## Límites y publicación manual

No se dispuso de Android físico. Quedan pendientes la comprobación con teclado/IME real, el botón Atrás físico y el gesto de pulsación prolongada en un dispositivo táctil. La recuperación de red lenta, cancelación y el teclado se comprobaron mediante componentes y viewport de ensayo; eso no reemplaza una prueba física.

El arrastre táctil de bibliotecas se habilita por pulsación prolongada en vistas divididas de al menos 1024 px, donde se puede alcanzar un destino. En teléfono, la biblioteca ocupa la pantalla y utiliza los botones y la selección múltiple. La selección no requiere arrastre.

Los cambios son web. La configuración Android existente carga `https://app.arezges.com`; no se requiere una nueva compilación Android para estas mejoras. Corresponde publicar manualmente la versión web y hacer una comprobación final en el dispositivo físico antes de dar por cerrada su aceptación.

Commits de implementación: `d36d041e` (días y acciones), `3e3c6992` (bibliotecas y arrastre), `b0bd6f70` (edición móvil y selección múltiple), seguidos por el commit de integración, pruebas y capturas de esta rama. Para publicar, revisar e integrar estos commits en ese orden sobre una base que ya contenga `bd9290e9` y usar el procedimiento habitual de publicación web. No se realizó push, merge, deploy ni publicación en tiendas.

Archivos principales: `app/rutinas/page.tsx`, `componentes/routine-editor-workspace.tsx`, `routine-editor-premium.module.css`, `routine-library-drag.tsx`, `routine-library-picker.module.css`, `exercise-library.tsx`, `training-library-block-picker.tsx`, `routine-exercise-compact-summary.tsx`, `use-routine-editor-immersive.ts`, controles de días/menús y los estilos acotados al modo editor de `app/globals.css`.
