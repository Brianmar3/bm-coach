# Planilla imprimible y opciones de PDF

Continuación del generador incorporado en `bc5d842a`, en la rama `codex/routine-pdf-sticky` y el worktree `C:\bmcoach-local\.vercel\routine-pdf-sticky`.

## Comportamiento

«Exportar PDF» ofrece **Planilla imprimible** como opción predeterminada y **PDF detallado** como alternativa. Ambos formatos permiten elegir colores del gimnasio o blanco y negro, A4 vertical u horizontal, todos los días o una selección. Si la selección queda vacía, se ocultan descarga e impresión y se solicita elegir un día.

La planilla incluye nombre y logo de marca, rutina, alumno opcional, inicio, duración y objetivo. Cada día tiene una tabla independiente. Los bloques mantienen su orden y muestran tipo, nombre, indicaciones, rondas, tiempos, pausas y objetivos. Las filas incluyen número, ejercicio, series cuando corresponden, repeticiones/tiempo/distancia, descanso, carga indicada cuando existe, casilleros por semana y observaciones cuando existen. RIR/RPE, tempo, lateralidad y ejercicios opcionales se conservan sin convertir circuitos o movilidad en prescripciones de fuerza. Cada día dispone de líneas para anotaciones manuales.

El seguimiento se reparte en bandas de hasta cuatro semanas en vertical y ocho en horizontal. Los casilleros semanales mantienen al menos 30 puntos de ancho; no se añaden semanas después de la duración real ni se reduce la tipografía para comprimir programas largos. Cada banda identifica las semanas que abarca. Cuando no hay duración definida se muestra un casillero de carga libre, sin inventar semanas. La fecha ausente se deja en blanco para completarla a mano.

Los ejercicios no se dividen entre páginas. Las tablas que continúan repiten día, banda de semanas, columnas y contexto del bloque. Las observaciones o nombres excepcionalmente extensos se referencian mediante notas numeradas que conservan el texto completo fuera de la fila. La sección de notas mantiene su encabezado junto al comienzo del contenido. Se aprovecha el espacio para varios días por página cuando sus filas e indicaciones lo permiten.

El PDF detallado mantiene la distribución descriptiva anterior, con indicaciones, materiales, alternativas y detalles técnicos completos. También muestra la fecha de inicio cuando está disponible.

## Reutilización y alcance

Se conserva `createRoutinePdf`, sus fuentes integradas, marca, numeración, tipografía, ajuste de texto y guardado. Se añade una distribución de tablas en `routine-pdf-sheet.ts`; el renderizador común incorpora bordes y fondos discretos. Las mismas coordenadas y dimensiones alimentan el PDF, la vista previa SVG y el documento para imprimir. La orientación de impresión se deriva del documento generado. En blanco y negro también se convierte el logo a gris en el navegador antes de incorporarlo al PDF y a la vista previa.

No se añaden dependencias, migraciones, variables de entorno ni servicios externos. La consulta sigue usando el endpoint autorizado existente y su filtrado por workspace. La proyección imprimible únicamente añade `startDate`, un dato de planificación de la rutina. No se modifican autenticación, asignaciones, planificación, entrenamientos, históricos, portal del alumno ni los estilos o el comportamiento sticky del editor.

La llamada anterior al generador sin opciones conserva el formato detallado para compatibilidad; el diálogo utiliza explícitamente la nueva configuración predeterminada de planilla.

## Validación

- `npm run test:routine-pdf`: **17 pruebas aprobadas**, incluidas las 11 anteriores. Cubre ambos formatos, permisos de ruta, documentos reales A4, dimensiones, límites del texto, filas completas, numeración, ausencia de páginas vacías, todas las semanas, duración máxima de 104 semanas, ambos sentidos de orientación, selección parcial/vacía, ocho tipos de bloques, columnas opcionales, fechas, notas pequeñas y enormes, marca y glifos.
- Regresión focalizada de editor, historial local/conflictos y bloques: **32 pruebas aprobadas** (`routine-editor-state`, `routine-editor-conflict`, `training-blocks`).
- Lint de los archivos modificados: aprobado. TypeScript de aplicación y pruebas nuevas: aprobado mediante la configuración auxiliar local `.vercel/tsconfig.check.json`.
- Lint general, excluyendo sólo los auxiliares `.vercel`: mantiene **52 errores y 5 advertencias** en archivos ajenos. TypeScript general mantiene **59 errores en pruebas antiguas**, con diagnósticos idénticos a los registrados en la base. No se ocultan ni corrigen problemas de otros módulos.
- Build Next.js 16.2.10 de producción: comprobación de tipos y generación estática local con un worker; se restaura la configuración original después de ejecutar. Sin publicación.
- Ejemplos visuales con tres ejercicios por día, observaciones y cuatro semanas: **2 días en 1 página, 3 días en 2, 4 días en 2 y 5 días en 3**. Inspección de documentos renderizados con Poppler. El programa de 13 semanas con dos días y ocho ejercicios por día ocupa seis páginas y repite encabezados al continuar tablas.
- Navegador local con datos ficticios: planilla predeterminada, formato detallado, alumno opcional, color, orientación, días seleccionados y bloqueo de selección vacía. Vista móvil de 390 × 844 y escritorio. Descarga de ambos formatos comprobada. PDF parcial de Tabata descargado: una página A4 horizontal, únicamente el día elegido. Al renderizarlo, **0 píxeles de color**, incluido el logo.
- La orden de impresión prepara un documento con la orientación correspondiente y la misma vista previa. El navegador de comprobación bloqueó la inspección automática posterior al abrir impresión; no se certifica una salida física ni la configuración del diálogo del sistema.

## Límites

La cantidad de hojas depende del número de ejercicios, observaciones y semanas; no se garantiza comprimir toda rutina en una hoja. Los programas extensos repiten las prescripciones por banda de semanas para que cada planilla se pueda usar por separado. Las notas fuera de la fila pueden continuar en otra página. No se inventan fecha, duración ni datos faltantes. El tamaño mínimo del texto de ejercicios es 8,5 puntos y los encabezados de columnas usan 7,5 puntos.

En móvil la vista previa ajusta la hoja a la pantalla; el PDF descargado permite usar el zoom del visor. La impresión efectiva depende del navegador, escala, papel e impresora: se recomienda A4 y escala 100 %. No se probó impresora física ni Android/iOS físicos. Se mantienen los avisos previos para logos no disponibles y símbolos sin glifo.

No se realizó push, merge ni deploy. La publicación queda a cargo del usuario.
