# Personalización del espacio: vista previa y subtítulo

Base: origin/main `dc8c7b7a`. Worktree aislado `.vercel/personalization-preview`, rama `codex/personalization-preview`. No se incorporaron cambios de otros worktrees.

## Cambios

- Una sola vista previa con el componente compartido de cabecera. Arriba en móviles y lateral derecha en escritorio ancho, sticky debajo de la cabecera. Tres secciones: Identidad del espacio, Color principal y Estilo del logo.
- Nombre, color, estilo y archivo local son borradores hasta Guardar. Miniatura del logo propio y controles de reemplazo, eliminación y restablecimiento. Guardado fijo por encima de la navegación; con teclado móvil se devuelve al flujo del formulario junto con la vista previa para evitar superposiciones. Se reutiliza `data-trainer-keyboard` del shell existente.
- Estado de cambios pendientes y confirmación de guardado. Se conservan las advertencias de salida de Configuración y se agregan a los enlaces del resto de la interfaz.
- Subtítulo DEFAULT, CUSTOM (máximo 50 caracteres) o HIDDEN. CUSTOM y HIDDEN requieren PREMIUM también en el servidor. Ocultar elimina el nodo y su espacio. El original conserva G, E y S doradas. Nombre vacío guarda ArezGES.
- Los campos opcionales `subtitleMode` y `customSubtitle` se guardan en el JSON de configuración ya existente por workspace. Los registros anteriores conservan el original; un downgrade utiliza el original sin borrar el subtítulo premium guardado. La carga del entrenador y del alumno sigue usando el workspace de su sesión. Master permanece institucional.
- Para el guardado con archivo, PUT de settings admite multipart y reutiliza las validaciones de formatos, tamaño y firma de los logos. Se carga el nuevo archivo privado al pulsar Guardar y se confirma su referencia en la transacción de configuración. Si el guardado falla se retira el archivo nuevo; el anterior se retira después de confirmar la transacción. La carga se limita al plan PREMIUM y al workspace autenticado; no se aceptan URLs arbitrarias. Los endpoints anteriores se conservan por compatibilidad, pero este formulario ya no los llama al editar.

## Validación

- 24 pruebas focalizadas aprobadas: `node --test --experimental-strip-types tests/workspace-personalization.test.mjs tests/workspace-branding-runtime.test.cjs tests/configuration-plans.test.ts`.
- Se comprobaron la ruta de guardado, permisos FREE/STARTER/PRO/PREMIUM, valores inválidos, límites, fallback, preservación tras downgrade, aislamiento del workspace de sesión, render del subtítulo oculto y escape de texto, archivos y rollback, y que el borrador no envía solicitudes antes de Guardar y se conserva tras errores.
- Suite ampliada de branding: 42 aprobadas y 7 fallos preexistentes de expectativas textuales sobre archivos que ya no coinciden con esas pruebas. La comparación de las mismas pruebas contra las fuentes de HEAD reprodujo los 7 fallos; no se modificaron funciones ajenas para satisfacerlos. Evidencia local en `.vercel/baseline-tests.log` y `.vercel/final-tests.log` (el segundo registro precede a la última prueba añadida, por eso indica 41 aprobadas).
- ESLint de todos los archivos de aplicación afectados y la prueba nueva: aprobado.
- Build completo Next.js 16.2.10/Turbopack con comprobación TypeScript: aprobado. Se indicó temporalmente la raíz del worktree y se restauró `next.config.ts`.
- TypeScript de las fuentes de aplicación: aprobado. `tsc --noEmit` del repositorio completo encuentra errores existentes en 23 archivos de pruebas ajenos a esta mejora; no hay errores en app/componentes/lib/types. No se amplió la tarea para corregirlos.
- Revisión visual en navegador con el componente real montado en un arnés local de datos ficticios, sin backend ni credenciales: 320×700, 390×844 y 1440×900; temas claro y oscuro, cambios instantáneos, color ACCENT, nombre vacío, subtítulo personalizado/oculto, preview sticky y separación del guardado respecto de la navegación. Sin desbordamiento horizontal. El guardado visual del arnés es simulado; la ruta se prueba aparte con repositorios y almacenamiento interceptados.
- Capturas locales: `.vercel/mobile-dark.jpg`, `.vercel/mobile-light.jpg`, `.vercel/desktop-light.jpg`. No se repitió una prueba física en Android ni se realizaron llamadas reales a Blob o bases de producción. El tema sistema conserva el runtime de apariencia existente; no se cambió su configuración.

## Publicación

No requiere migración, nuevas variables ni dependencias. Preparado para revisión del commit local; antes de autorizar una publicación conviene revisar en Preview el guardado real con Blob configurado y el teclado de Android. No se efectuó push, despliegue ni modificación de Production. Los fallos preexistentes de pruebas y de tipos indicados arriba continúan pendientes fuera de este alcance.
## Archivos del commit

- `app/configuracion/page.tsx`
- `app/api/store/[collection]/route.ts`
- `componentes/workspace-personalization.tsx`
- `componentes/workspace-personalization.module.css`
- `componentes/app-brand-identity.tsx`
- `componentes/app-brand-identity.module.css`
- `lib/workspace-branding.ts`
- `lib/workspace-branding-server.ts`
- `lib/workspace-personalization-logo.ts`
- `lib/browser-store.ts`
- `types/gestion.ts`
- `tests/workspace-personalization.test.mjs`
- `tests/workspace-branding.test.ts`
- `tests/configuration-plans.test.ts`
- `docs/workspace-personalization.md`
