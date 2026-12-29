# Ajustes visuales del panel de Rutinas

Base: `origin/main`, commit `2769f27c5208892cd3690d99a80d18fef90f15a9`.
Rama: `codex/routines-visual-polish`.
Worktree: `C:\bmcoach-local\.vercel\routines-visual-polish`.

## Cambios

- Pestañas móviles en tres columnas iguales, centradas y sin desplazamiento horizontal. La distribución de escritorio se conserva.
- Revisar duplicados pasa a una sección secundaria «Herramientas de rutinas» dentro de filtros, separada por un divisor. Se reutiliza el cierre del panel de filtros existente al abrir el modal.
- Buscador sin tarjeta exterior adicional, con el componente compartido de búsqueda y filtros.
- Indicadores móviles de 78 px mínimos frente a los 90 px anteriores, conservando contadores, iconos y selección. Sin cambios de tamaño en escritorio.
- Modal con X accesible, textos solicitados, ancho acotado, márgenes seguros, ajuste de nombres largos, altura limitada al viewport y desplazamiento interno. Conserva las decisiones explícitas de conservación, archivo y eliminación, además de la confirmación y las verificaciones existentes.
- Colores neutros del modal adaptados al tema y acento; contraste del aviso de archivado corregido en tema claro.
- Concordancia «1 cliente / N clientes con rutina vigente».
- Espacio inferior adicional sólo en el panel principal para desplazar las últimas acciones por encima del botón flotante y la navegación fija. No se modifican el botón, sus posiciones ni las tarjetas.

## Validaciones

- 11 pruebas focalizadas aprobadas: `node --test --experimental-strip-types tests/routines-visual-polish.test.mjs tests/routine-duplicates.test.ts`.
- ESLint de los archivos TypeScript/TSX y del test intervenidos, sin errores ni advertencias.
- TypeScript de la aplicación y build local de producción con Next 16.2.10/Turbopack.
- Revisión visual local con componentes reales, markup de pestañas/buscador extraído de la página y datos ficticios. Anchos 320, 360, 390 y 430 px: tres pestañas del mismo ancho y ningún desbordamiento horizontal del documento. Modal con contenido largo también sin desbordamiento lateral; revisión de escritorio a 1440 px.
- Modal vacío en oscuro; contenido con coincidencias en claro, acentos dorado y azul, apertura desde filtros, cierre con X y acceso a las últimas acciones junto al botón flotante. Color final del aviso de archivado en claro comprobado: `rgb(154, 52, 18)`.
- Lógica de detección, APIs, objetivos, asignaciones, editor, portal y contenidos de Biblioteca/Seguimiento sin modificaciones. No se ejecutan eliminaciones, archivos ni escrituras reales durante la revisión visual.

## Límites

La revisión es local en navegador con datos ficticios; no reemplaza una comprobación en Android físico ni una sesión autenticada con su barra nativa y áreas seguras reales. Los estilos contemplan `safe-area-inset-*`. No se probaron ni modificaron datos de Production.

Sin dependencias, variables de entorno ni migraciones nuevas. Build con auxiliar local ignorado que fija la raíz del worktree anidado y un worker; `next.config.ts` se restaura antes del commit.

## Archivos

- `app/rutinas/page.tsx`
- `componentes/routine-management-overview.module.css`
- `componentes/routine-duplicates-review.tsx`
- `componentes/routine-duplicates-review.module.css`
- `tests/routines-visual-polish.test.mjs`
- `docs/routines-visual-polish.md`

Entrega exclusivamente en commit local. Sin push ni despliegue.
