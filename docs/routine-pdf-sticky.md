# Editor fijo y exportación de rutinas a PDF

La ampliación con planilla imprimible y opciones de formato se documenta en [routine-pdf-sheet.md](routine-pdf-sheet.md).

Base: `origin/main`, commit `2fb5bf816b52f6b967e1a3cdbfabfa90e450a217`.
Rama: `codex/routine-pdf-sticky`.
Worktree: `C:\bmcoach-local\.vercel\routine-pdf-sticky`.

## Cambios

- En escritorio de más de 1200 px, ambas columnas laterales permanecen debajo de la cabecera. Un `ResizeObserver` mide la cabecera, incluso cuando sus botones ocupan más de una línea. La altura disponible limita cada columna y permite desplazamiento interno. Se conservan los diseños de móvil, tablet y biblioteca de ejercicios abierta.
- «Exportar PDF» aparece en las acciones de rutinas y plantillas existentes, en el detalle, en el editor de una rutina guardada y junto al aviso de guardado al terminar. Siempre consulta la última versión persistida; no convierte un borrador local sin guardar.
- Vista previa paginada, descarga real de PDF y documento para imprimir. A4 vertical, papel blanco, Noto Sans integrada, color de marca con contraste sobre blanco, logo, nombre del gimnasio/entrenador, alumno opcional, objetivo, duración, días, entrada en calor, bloques y ejercicios ordenados, prescripciones, indicaciones, alternativas, observaciones y espacios para registrar cargas.
- Fuerza, circuitos, intervalos/Tabata, EMOM, AMRAP, por tiempo, movilidad y bloques libres conservan sus métricas. No se convierten en una tabla de fuerza uniforme. Se incluyen RIR/RPE, tiempos, distancias, rondas, descansos, cargas y tempo cuando están indicados.
- La vista previa SVG y el PDF comparten el mismo cálculo de posiciones y ajuste de texto. Los ejercicios que caben en una página no se dividen. Los textos que exceden una página continúan con una indicación explícita. Todas las páginas llevan numeración y «Generado con ArezGES».

## Datos, permisos y dependencias

`GET /api/rutinas/[id]/export` exige una sesión administrativa vigente y un workspace de entrenador autorizado. Reutiliza la política de acceso de rutinas, incluidas plantillas globales de lectura. Las asignaciones se filtran por workspace y estado activo antes de ofrecer los nombres de alumnos. El documento puede exportarse sin alumno.

La respuesta usa una proyección imprimible: no incluye contactos, credenciales, seguimiento, salud, sesiones ni historial. No se envían datos a proveedores de generación de PDF. La generación ocurre en el navegador; la tipografía se sirve desde el proyecto y el logo personalizado utiliza el acceso autorizado existente. La respuesta privada no se almacena en caché.

Dependencias añadidas: `pdf-lib@1.17.1` y `@pdf-lib/fontkit@1.1.1`, cargadas al preparar el documento. Noto Sans Regular está incluida con su licencia OFL en `public/fonts/routine-pdf/`; origen de la fuente: repositorio oficial `notofonts/noto-fonts`. No hay migraciones, variables nuevas ni escrituras a datos de producción. No cambia la planificación, el entrenamiento, los históricos ni el portal del alumno.

## Validaciones

- `npm run test:routine-pdf`: 11 pruebas aprobadas. PDF real y A4, numeración, todos los formatos, rutinas genéricas/asignadas, documento corto de una página, documento extenso de 17 páginas, notas enormes, palabras sin espacios, ejercicios completos, datos legacy, valores cero, logo, contraste de marca y advertencia de símbolos sin glifo.
- Pruebas de ruta: rechazo de sesión/workspace no autorizado y rutina ajena antes de leer datos; filtrado de alumnos por workspace; proyección y política de caché.
- Regresión ampliada de editor, conflictos, vista del entrenador y bloques: 100 pruebas, 91 aprobadas y 9 fallos. Las mismas 9 fallan contra los archivos originales de la base (91 pruebas originales: 82 aprobadas y 9 fallos). Se compararon las fuentes originales mediante una lectura local alternativa, sin reemplazar archivos del worktree. Los dos casos nuevos adicionales de marca y glifos también pasan por separado.
- Lint de todos los archivos modificados: aprobado. Lint general (`npm run lint -- --ignore-pattern '.vercel/**'`): 52 errores y 5 advertencias en archivos ajenos a este cambio. Se excluyen sólo los auxiliares locales de validación visual.
- TypeScript de aplicación y pruebas nuevas: aprobado (`npx tsc --noEmit --project .vercel/tsconfig.check.json`, configuración auxiliar local). El `tsc --noEmit` general reporta 59 errores en pruebas antiguas; los 59 diagnósticos son idénticos al comparar con las fuentes originales. No se modifican pruebas ajenas para ocultarlos.
- Build de producción Next.js 16.2.10: aprobado, incluidas comprobación de tipos y generación de 88 páginas estáticas. Se limitó localmente a un worker y al directorio del worktree para evitar resolver otros checkouts. La configuración del proyecto quedó restaurada.
- Navegador con datos ficticios: escritorio 1440×900 y móvil 390×844. Ambas columnas permanecieron aproximadamente a 84,8 px bajo la cabecera después del desplazamiento; el inspector permitió recorrer su contenido internamente. Sin desborde horizontal. En móvil, navegación de días estática y vista previa lateral oculta, conservando el diseño existente.
- Vista previa móvil y escritorio, cambio de alumno con teclado nativo, descarga desde el enlace y preparación del iframe de impresión comprobados. El PDF descargado se abrió con Poppler: A4, cinco páginas, alumno elegido, logo y tipografía incorporada. Documentos renderizados a PNG para inspeccionar márgenes, texto y saltos de página.

## Límites

- El modelo de rutina no guarda una frecuencia semanal explícita. Se muestran los días programados y «Frecuencia semanal: a definir», sin inventar una frecuencia a partir del número de días.
- Los textos más largos que una página necesariamente continúan en la siguiente. Noto Sans cubre los acentos habituales; los símbolos sin glifo se sustituyen por `?` y generan un aviso visible.
- Si el logo no puede cargarse, el documento sigue disponible con el nombre de marca y un aviso. No se probó una caída real de Blob ni una base de datos multiworkspace en producción: las pruebas de la ruta usan dobles locales y la política existente.
- La impresión depende del navegador y del sistema. Se verificó la preparación del documento, no una impresora física ni Android/iOS físicos. Si el navegador no permite imprimir, se puede descargar y abrir el PDF en su visor habitual.
- Los fallos generales de lint, TypeScript de pruebas antiguas y las nueve aserciones antiguas de regresión quedan documentados, sin ampliar el alcance a módulos ajenos.

No se realizó push, merge ni deploy. La publicación es manual.
