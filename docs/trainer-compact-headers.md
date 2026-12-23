# Cabeceras compactas del entrenador

Rama: `codex/trainer-compact-headers`. Worktree: `C:\bmcoach-local\.vercel\trainer-compact-headers`. Base: `b4310c9f` de origin/main.

## Alcance

Cabecera compartida de uso explícito en Clases, Alumnos, Rutinas, Evaluaciones, Pagos, Resumen mensual, Configuración, Eventos, Seguimiento y Ranking. Se elimina la descripción redundante de Clases y se conservan su navegación secundaria y distribución. Resumen mensual y Seguimiento conservan sus aclaraciones necesarias. Configuración mantiene el regreso móvil y la jerarquía de subsecciones. Los consumidores que no activan la cabecera compacta conservan la presentación anterior de ModuleShell.

No se modifican Dashboard, cabecera global, identidad compartida, portal alumno, Master, APIs, permisos, base de datos, dependencias ni migraciones. No se ejecutó push, merge ni despliegue.

## Archivos

- app/alumnos/page.tsx
- app/configuracion/page.tsx
- app/eventos/page.tsx
- app/pagos/page.tsx
- app/ranking/page.tsx
- app/resumen-mensual/page.tsx
- app/rutinas/page.tsx
- app/seguimiento/page.tsx
- componentes/classes-agenda.module.css
- componentes/classes-module-header.tsx
- componentes/module-shell.tsx
- componentes/points-ranking.tsx
- componentes/professional-evaluations-dashboard.tsx
- componentes/routine-follow-up-dashboard.tsx
- componentes/trainer-module-header.module.css
- componentes/trainer-module-header.tsx
- tests/trainer-module-header.test.mjs
- docs/trainer-compact-headers.md

## Validaciones

- Pruebas específicas de cabecera: 5/5 aprobadas, incluidos render, descripciones, jerarquía, acciones, compatibilidad de ModuleShell y navegación de Clases. Se reutilizó el resultado aprobado; no se repitieron al retomar.
- TypeScript de aplicación: aprobado en la ejecución previa. El build final también comprueba los tipos.
- Comprobación de alcance: 10 archivos protegidos sin cambios; vinculaciones de eventos y llamadas de datos iguales en las 13 vistas comparadas; inputClass y directorios protegidos sin cambios.
- Revisión local de las 11 variantes de cabecera a 390 y 1440 píxeles: tipografía principal de 21.6 px, sin desbordamiento horizontal. También se comprobó Eventos a 320 px, tema sistema, tema claro y marca azul. Se comprobó la recepción de acciones Crear evento y Volver a Configuración en la galería.
- La galería usa los componentes reales de cabecera y un contenido de ejemplo, sin cuentas ni acceso a producción. No constituye una prueba completa de los módulos ni una prueba física de Android. Las funciones existentes no se volvieron a ejecutar contra datos reales.
- Capturas locales (no incluidas en el commit): `.vercel/headers-mobile.jpg` y `.vercel/headers-desktop.jpg`.
- Lint anterior del conjunto intervenido: un error preexistente en app/alumnos/page.tsx:508, react-hooks/set-state-in-effect. El diff de Alumnos solamente cambia los tres envoltorios ModuleShell; ese efecto permanece intacto. No se añadieron supresiones ni cambios funcionales para corregirlo.
- Lint final de los otros 13 archivos TypeScript/TSX intervenidos y la prueba nueva: aprobado sin errores ni advertencias.
- Build final de producción: aprobado; compilación, TypeScript y generación de las 87 páginas completadas. La primera ejecución local quedó bloqueada por el entorno y se detuvo; la ejecución con permisos adecuados terminó correctamente. next.config.ts fue restaurado automáticamente y no forma parte de los cambios.
