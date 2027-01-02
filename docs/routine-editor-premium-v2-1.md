# Editor de rutinas Premium 2.1

Rama: codex/routine-editor-premium-v2-1. Worktree: C:/bmcoach-local/.vercel/routine-editor-premium-v2-1. Base origin/main: 2d9cc08c. Directorio principal intacto. Sin producción, migraciones, push, merge ni deploy.

## Etapa 1 — Navegación (implementada)

Causa: X y el cierre registrado para Escape/Atrás llamaban al cierre de la biblioteca aun con una ficha abierta. Además la rama de resultados se desmontaba. Ahora el cierre consume un solo nivel; los resultados permanecen montados y ocultos durante la consulta. Se conservan búsqueda, filtros, pestaña, selección y scroll del mismo nodo. La biblioteca de bloques consume primero su vista previa expandida. Las consultas de ficha cancelan respuestas anteriores y muestran un error recuperable en lugar de rechazos sin tratar.

Validación: 11/11 pruebas React/JSDOM, incluidas dos aperturas consecutivas y cierres X/Escape, conservación del nodo, scroll y selección. Navegador local con componentes reales y datos ficticios: X en escritorio y Atrás en viewport 390×844 regresan a la biblioteca con la selección intacta. El editor/destino no se desmonta. Android físico pendiente; Atrás del navegador no equivale a certificación del dispositivo.

Video: inspeccionado el tramo restante 12–71,7 s con ocho fotogramas. Se observa la ficha a 28,7 s, el editor a 37 s, texto Ocultar ejercicios partido y menú del ejercicio superpuesto a 45,4 s. No se infiere el gesto exacto a partir del muestreo. La regresión de cierre se reprodujo mediante los controles reales y pruebas de componentes.

## Estado

Tres etapas implementadas y documentadas debajo. Ver los resultados y las limitaciones antes de publicar.

## Etapa 2 — Experiencia móvil (implementada)

- Selector más compacto, nombres de hasta dos líneas, acción Agregar fija al extremo y margen de revelado del seleccionado; conserva los menús existentes.
- Menús de ejercicios, días y bloques en panel inferior móvil con fondo de cierre, título y foco; en escritorio conserva el menú anclado. Ejercicios reutilizan Editar, Duplicar, Mover, Reemplazar y Eliminar existentes.
- Campos cotidianos editables en grilla de tres columnas, con los mismos obligatorios y límites nativos que el detalle para que el aviso aparezca en el campo visible; los duplicados del detalle avanzado se ocultan únicamente en celular. Parámetros avanzados y edición manual muscular siguen disponibles. Se mantiene el editor de escritorio.
- Tarjetas seleccionadas de biblioteca destacadas, contador explícito, Cancelar selección y acción inferior. Controles táctiles de 44 px. Buscador, filtros y pestañas conservan su comportamiento.
- Vista previa móvil en tarjetas con etiquetas de parámetros, sin tabla ancha. No muestra series de fuerza para bloques temporizados. PDF intacto.
- Inmersión desde el creador; propiedad compartida para que la transición entre creador y editor no restaure prematuramente la navegación general. Barra inferior aprobada intacta; oculta ante teclado como antes.

Validación: 18/18 pruebas React, incluyendo transición de inmersión y rutinas de 1, 3, 5, 7 y 14 días con nombres largos. Lint focalizado sin errores. Navegador local: 320, 360, 390, 430, 768 y 1440 px sin desbordamiento horizontal; menú inferior real, biblioteca con selección, vista previa, tema oscuro y claro con acento azul, rutina extensa de 8 días/15 ejercicios por bloque. Capturas en docs/visuals/routine-editor-v2-1. Estas son pruebas de navegador, no de Android físico; teclado físico y gestos nativos siguen pendientes.

Siguiente: etapa 3 y comprobaciones finales de persistencia, regresión, TypeScript y build.

## Etapa 3 — Clasificación muscular (implementada)

La auditoría reproducible (`node scripts/audit-routine-muscles.mjs`) examinó 1.324 ejercicios del dataset, cero ejercicios BM personalizados y los 12 bloques sugeridos. En los 1.324 registros, `muscleGroup` coincide con el primer elemento de `secondaryMuscles`; en 1.322 difiere del objetivo principal. El transformador importa literalmente `muscle_group`; la traducción conserva ese significado. No era un error del cálculo de series, sino del campo copiado por los sugeridos. La inserción individual usaba el objetivo principal, pero sin agrupar Dorsales/Espalda alta y Pectorales/Deltoides según la taxonomía del editor.

`primaryRoutineMuscleGroup` centraliza el objetivo estructurado y la taxonomía para nuevas inserciones individuales y sugeridas. No utiliza coincidencias de palabras. Incluye dos correcciones explícitas por identidad para los pesos muertos rumanos convencionales del catálogo (0085 y 1459), conforme a la referencia solicitada; conserva el origen y los secundarios para trazabilidad. No modifica el JSON importado ni reescribe rutinas, bloques personales o modificaciones manuales guardadas.

Resultado: jalones y remos → Espalda; press de banca → Pecho; press militar → Hombros; goblet → Cuádriceps; rumanos identificados → Isquiotibiales; bíceps directo sigue como Bíceps. El cálculo existente cuenta sólo STRENGTH; no convierte rondas, minutos, intervalos ni movilidad en series. La edición manual sigue actualizando el resumen.

Informe completo por ID: [routine-muscle-audit-v2-1.json](routine-muscle-audit-v2-1.json). Hay 31 señales para revisión manual: 29 objetivos cardiovasculares (se presentan como Cuerpo completo, no como un músculo inventado) y dos registros que repiten el principal entre secundarios. La revisión estructural automatizada no certifica anatómicamente cada variante; esa revisión editorial individual queda fuera de esta certificación técnica. No se corrigen automáticamente variantes ambiguas por su nombre.

Validación muscular: 12/12 pruebas entre clasificación, resumen y sugeridos. Incluyen los 1.324 registros, independencia del nombre, doce series de Espalda sin doble contabilización de Bíceps, modificación manual, destino independiente, copias sin mutar originales y todos los formatos no basados en series.

## Persistencia y seguridad

PostgreSQL 18 local, base nueva `arez_day_removal_qa`, exclusivamente 127.0.0.1:55483; URL construida por el arnés, sin cargar .env. Inicialización del esquema únicamente en esa base desechable. Se ejecutaron PUT/GET reales con Prisma y autorización por workspace; sólo la sesión firmada se suplanta en el arnés.

Aprobado: guardar y reabrir el bloque Espalda corregido, modificar manualmente un grupo y conservarlo al reabrir. Además 18 casos de eliminación/guardado/reapertura y 3 rechazos (workspace ajeno 404, cero días 400, revisión obsoleta 409). Comparación de sesiones, bloques realizados, ejercicios, cargas, comentarios, asignaciones y otras rutinas/clientes: sin alteraciones. La instancia de ensayo se detuvo. Se incluyó una rutina archivada con historial entre los controles inmutables; no se intentó reescribirla. La implementación no contiene procesos de actualización de registros existentes.

## Validación técnica y limitaciones

- React/JSDOM: 18/18.
- Clasificación, métricas y sugeridos: 12/12.
- Regresión editor y PDF: 90/91; el único fallo es la aserción textual preexistente «Nueva rutina abre el selector de origen desde la acción principal y el acceso flotante», ya documentada en la base. No es un fallo funcional nuevo.
- Lint focalizado de ambas etapas: sin errores. Lint global: 52 errores y 5 advertencias, igual que la base.
- Build Next 16.2.10/Turbopack: aprobado, incluida compilación TypeScript y generación de páginas. La configuración temporal de un trabajador se restauró al finalizar; no se incluye en el commit.
- TypeScript general, después de generar tipos Next: 59 diagnósticos preexistentes, idénticos a la base; ningún diagnóstico nuevo. Antes de generar tipos aparecían además 74 referencias RouteContext sin generar, resueltas por el build.
- Android físico, teclado real y gesto Atrás de su WebView: pendientes. Las pruebas responsive/Atrás fueron de navegador y las del teclado fueron de componentes, sin declarar una prueba física.
- No hay migraciones, nuevas dependencias ni variables de entorno de producto. No se tocó la generación de PDF ni los módulos del alumno. Los registros históricos y las plantillas personales anteriores conservan sus valores; las clasificaciones antiguas pueden corregirse manualmente por el entrenador. Una actualización masiva requeriría un proyecto separado con respaldo y autorización.
- Basta publicación web: estos cambios no agregan APIs nativas ni cambian Capacitor. No requieren recompilar Android; queda pendiente la comprobación física antes de certificar su experiencia nativa.

## Entrega y publicación manual

Commits: etapa 1 `4e4fad02`; etapa 2 `d4bc192e`; etapa 3: consultar el HEAD local. Implementación preparada para revisión/publicación web manual, con las limitaciones anteriores; no equivale a una certificación de Android físico.

Capturas comparativas en [visuals/routine-editor-v2-1](visuals/routine-editor-v2-1): antes móvil, menú inferior, escritorio, vista previa, tema claro/acento azul y biblioteca a 320 px.

Instrucciones PowerShell para el responsable de publicación (NO ejecutadas por el agente):

```powershell
Set-Location 'C:\bmcoach-local\.vercel\routine-editor-premium-v2-1'
git status --short
git log --oneline -3
git fetch origin
git log --oneline origin/main..HEAD
git diff --stat origin/main...HEAD
# Sólo después de revisar y decidir publicar la rama:
git push -u origin codex/routine-editor-premium-v2-1
```

Revisar e integrar la rama mediante el procedimiento habitual del repositorio y publicar manualmente en Vercel. No operar sobre el directorio principal con cambios ajenos. El agente no realizó push, merge ni deploy.

Resultados estructurados: [routine-editor-v2-1-validation.json](routine-editor-v2-1-validation.json) y [PostgreSQL](routine-editor-v2-1-postgres-results.json). Build final repetido tras el ajuste de límites de los campos rápidos: aprobado.

Archivos de producto: estilos globales limitados al editor, página de rutinas, bibliotecas de ejercicios y bloques, paneles contextuales, selector/vista previa, creador e inmersión, campos rápidos, resolvedor muscular y constructor de sugeridos. Las pruebas y documentos se incluyen en los commits; no se cambiaron rutas de guardado ni esquema.
