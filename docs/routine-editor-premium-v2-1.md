# Editor de rutinas Premium 2.1

Rama: codex/routine-editor-premium-v2-1. Worktree: C:/bmcoach-local/.vercel/routine-editor-premium-v2-1. Base origin/main: 2d9cc08c. Directorio principal intacto. Sin producción, migraciones, push, merge ni deploy.

## Etapa 1 — Navegación (implementada)

Causa: X y el cierre registrado para Escape/Atrás llamaban al cierre de la biblioteca aun con una ficha abierta. Además la rama de resultados se desmontaba. Ahora el cierre consume un solo nivel; los resultados permanecen montados y ocultos durante la consulta. Se conservan búsqueda, filtros, pestaña, selección y scroll del mismo nodo. La biblioteca de bloques consume primero su vista previa expandida. Las consultas de ficha cancelan respuestas anteriores y muestran un error recuperable en lugar de rechazos sin tratar.

Validación: 11/11 pruebas React/JSDOM, incluidas dos aperturas consecutivas y cierres X/Escape, conservación del nodo, scroll y selección. Navegador local con componentes reales y datos ficticios: X en escritorio y Atrás en viewport 390×844 regresan a la biblioteca con la selección intacta. El editor/destino no se desmonta. Android físico pendiente; Atrás del navegador no equivale a certificación del dispositivo.

Video: inspeccionado el tramo restante 12–71,7 s con ocho fotogramas. Se observa la ficha a 28,7 s, el editor a 37 s, texto Ocultar ejercicios partido y menú del ejercicio superpuesto a 45,4 s. No se infiere el gesto exacto a partir del muestreo. La regresión de cierre se reprodujo mediante los controles reales y pruebas de componentes.

## Pendiente

Etapa 2: pulido móvil y validación visual. Etapa 3: auditoría muscular completa y corrección de nuevas inserciones. Al finalizar: regresión, PostgreSQL local, lint, TypeScript y build; capturas y limitaciones.
