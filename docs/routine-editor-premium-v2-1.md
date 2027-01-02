# Editor de rutinas Premium 2.1

Rama: codex/routine-editor-premium-v2-1. Worktree: C:/bmcoach-local/.vercel/routine-editor-premium-v2-1. Base origin/main: 2d9cc08c. Directorio principal intacto. Sin producción, migraciones, push, merge ni deploy.

## Etapa 1 — Navegación (implementada)

Causa: X y el cierre registrado para Escape/Atrás llamaban al cierre de la biblioteca aun con una ficha abierta. Además la rama de resultados se desmontaba. Ahora el cierre consume un solo nivel; los resultados permanecen montados y ocultos durante la consulta. Se conservan búsqueda, filtros, pestaña, selección y scroll del mismo nodo. La biblioteca de bloques consume primero su vista previa expandida. Las consultas de ficha cancelan respuestas anteriores y muestran un error recuperable en lugar de rechazos sin tratar.

Validación: 11/11 pruebas React/JSDOM, incluidas dos aperturas consecutivas y cierres X/Escape, conservación del nodo, scroll y selección. Navegador local con componentes reales y datos ficticios: X en escritorio y Atrás en viewport 390×844 regresan a la biblioteca con la selección intacta. El editor/destino no se desmonta. Android físico pendiente; Atrás del navegador no equivale a certificación del dispositivo.

Video: inspeccionado el tramo restante 12–71,7 s con ocho fotogramas. Se observa la ficha a 28,7 s, el editor a 37 s, texto Ocultar ejercicios partido y menú del ejercicio superpuesto a 45,4 s. No se infiere el gesto exacto a partir del muestreo. La regresión de cierre se reprodujo mediante los controles reales y pruebas de componentes.

## Pendiente

Etapa 2: pulido móvil y validación visual. Etapa 3: auditoría muscular completa y corrección de nuevas inserciones. Al finalizar: regresión, PostgreSQL local, lint, TypeScript y build; capturas y limitaciones.

## Etapa 2 — Experiencia móvil (implementada)

- Selector más compacto, nombres de hasta dos líneas, acción Agregar fija al extremo y margen de revelado del seleccionado; conserva los menús existentes.
- Menús de ejercicios, días y bloques en panel inferior móvil con fondo de cierre, título y foco; en escritorio conserva el menú anclado. Ejercicios reutilizan Editar, Duplicar, Mover, Reemplazar y Eliminar existentes.
- Campos cotidianos editables en grilla de tres columnas; los duplicados del detalle avanzado se ocultan únicamente en celular. Parámetros avanzados y edición manual muscular siguen disponibles. Se mantiene el editor de escritorio.
- Tarjetas seleccionadas de biblioteca destacadas, contador explícito, Cancelar selección y acción inferior. Controles táctiles de 44 px. Buscador, filtros y pestañas conservan su comportamiento.
- Vista previa móvil en tarjetas con etiquetas de parámetros, sin tabla ancha. No muestra series de fuerza para bloques temporizados. PDF intacto.
- Inmersión desde el creador; propiedad compartida para que la transición entre creador y editor no restaure prematuramente la navegación general. Barra inferior aprobada intacta; oculta ante teclado como antes.

Validación: 17/17 pruebas React, incluyendo transición de inmersión y rutinas de 1, 3, 5, 7 y 14 días con nombres largos. Lint focalizado sin errores. Navegador local: 320, 360, 390, 430, 768 y 1440 px sin desbordamiento horizontal; menú inferior real, biblioteca con selección, vista previa, tema oscuro y claro con acento azul, rutina extensa de 8 días/15 ejercicios por bloque. Capturas en docs/visuals/routine-editor-v2-1. Estas son pruebas de navegador, no de Android físico; teclado físico y gestos nativos siguen pendientes.

Siguiente: etapa 3 y comprobaciones finales de persistencia, regresión, TypeScript y build.
