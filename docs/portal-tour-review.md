# Revisión integral del tutorial del cliente

Revisión posterior: [accesos guiados y recuperación](portal-tour-guided-navigation.md). Ese informe describe el comportamiento actual; reemplaza la omisión automática por espera recuperable y cobertura explícita.

Base: `origin/main` en `5a5be592df1ad4866c78744c6edd4645eb640ab7`.
Rama local: `codex/portal-tour-review`.
Worktree: `C:\bmcoach-local\.vercel\portal-tour-review`.

## Diagnóstico y solución

- El recorrido de siete pasos en Mixto era una invitación incremental: el estado persistido conservaba las herramientas ya ofrecidas y sólo proponía las nuevas al cambiar de servicio. Ahora esa invitación dice explícitamente «Tenés herramientas nuevas» y ofrece el recorrido completo. Mixto usa la unión del catálogo de ambas modalidades, sin duplicados.
- Los marcadores en raíces de páginas resaltaban contenedores enormes. Se trasladaron a encabezados, controles, una serie del entrenamiento, resumen de asistencia, selectores y métricas reales de cargas.
- El posicionamiento calculaba la altura máxima con todo el viewport, aunque la tarjeta estuviera debajo de un objetivo. Ahora limita la altura al espacio realmente disponible arriba o abajo, usa el viewport visual y sus desplazamientos, respeta encabezados, navegación y áreas seguras, y conserva los controles fuera del texto desplazable. Si no cabe junto al objetivo, prioriza una tarjeta accesible sin dibujar un resaltado tapado.
- La barra inferior ya no se recorta contra su propio límite cuando es el objetivo. La tarjeta usa coordenadas locales al diálogo; el SVG también.
- Evolución de cargas dependía de una rutina y apuntaba al progreso general. Ahora muestra «Por ejercicio» de registros personales y sus métricas, también en Clases. El progreso de rutinas sigue como paso adicional en Personalizado y Mixto.
- Nutrición tiene tres pasos. El asistente adapta su explicación a la configuración y consentimiento existentes, sin habilitar nada ni realizar consultas.

La zona gris de las capturas Android no pudo reproducirse en un dispositivo real en este entorno. Los defectos de geometría identificados fueron corregidos; no se afirma una validación visual del WebView Android.

## Catálogo final por servicio

El orden es compartido y se filtra dinámicamente. ✓: disponible en esa modalidad; R: requiere rutina activa; C: requiere acceso activo a Clases; O: objetivo o estado semanal real disponible; P: módulo de puntos habilitado. Se omiten controles inexistentes tras una espera acotada, sin inventar datos ni marcar el paso como visto.

| Paso | Bloque / explicación | Clases | Personalizado | Mixto |
| --- | --- | :---: | :---: | :---: |
| home | Inicio | ✓ | ✓ | ✓ |
| navigation | Navegación | ✓ | ✓ | ✓ |
| weekly | Objetivo semanal y recompensa | O | O | O |
| attendance | Porcentaje de asistencia | C | — | C |
| attendance-history | Historial de asistencia | C | — | C |
| agenda | Hoy y próximos siete días | C | — | C |
| schedules | Horarios semanales | C | — | C |
| confirmation | Asistiré / No asistiré | C | — | C |
| routine | Rutina o estado sin asignación | — | ✓ | ✓ |
| routine-day | Día, ejercicios y descansos | — | R | R |
| training | Entrenamiento guiado, kg/reps/RIR y series | — | R | R |
| records-entry | Acceso al registro rápido (+) | ✓ | ✓ | ✓ |
| records | Nuevo registro personal | ✓ | ✓ | ✓ |
| record-history | Historial y filtros | ✓ | ✓ | ✓ |
| loads | Evolución de cargas por ejercicio | ✓ | ✓ | ✓ |
| workout-progress | Marcas y sesiones de entrenamiento | — | ✓ | ✓ |
| fee | Cuota, importe y vencimiento | ✓ | ✓ | ✓ |
| fee-history | Historial y medios de pago | ✓ | ✓ | ✓ |
| points | Puntos, misiones, rachas y medallas | P | P | P |
| ranking | Ranking mensual | P | P | P |
| nutrition | Recetas, recomendaciones y hábitos | ✓ | ✓ | ✓ |
| nutrition-plan | Planificación y compras | ✓ | ✓ | ✓ |
| assistant | Asistente según capacidades reales | ✓ | ✓ | ✓ |
| evaluations | Evaluaciones y evolución | ✓ | ✓ | ✓ |
| notifications | Campana y novedades | ✓ | ✓ | ✓ |
| profile | Foto y avatar | ✓ | ✓ | ✓ |
| profile-info | Información personal | ✓ | ✓ | ✓ |
| settings | Ajustes y Ayuda | ✓ | ✓ | ✓ |

Con todas las capacidades y objetivos disponibles: Clases 24, Personalizado 23, Mixto 28. No son cantidades fijas: sin rutina activa se conservan la explicación inicial y las herramientas generales, pero no se muestran selección de día ni entrenamiento guiado. Sin clases programadas se muestran agenda y estado vacío; no se simulan botones de confirmación.

## Experiencia y persistencia

Tarjeta compacta, borde de un píxel, progreso fino, grupos temáticos, acción principal destacada y Omitir secundario. El texto puede desplazarse dentro de la tarjeta; título y botones permanecen accesibles. Usa las variables de tema/acento existentes y respeta movimiento reducido.

Pausar conserva el estado `running` y el paso actual; desde el acceso al tutorial puede continuarse o elegirse el recorrido completo. Perfil y Ajustes → Ayuda permiten volver a abrirlo. Al completarlo regresa a Inicio manteniendo la protección de lectura durante esa navegación. Se conserva `welcome-v1` y el almacenamiento existente: los identificadores nuevos se ofrecen una sola vez, sin resetear el historial ni insistir con la misma invitación.

No se modifican reglas de negocio, permisos ni el tutorial del entrenador. Las escrituras permitidas durante la demostración siguen limitadas a los metadatos del tutorial. Continúan las protecciones existentes de API, cargadores de lectura, logros, misiones, entrenamiento automático y cola offline.

## Archivos modificados

- Motor, estilos, catálogo, geometría y capacidades: `componentes/portal-tour.tsx`, `componentes/portal-tour.module.css`, `lib/portal-tour.ts`, `lib/portal-tour-position.ts`, `lib/portal-tour-data.ts`.
- Objetivos precisos: `componentes/portal-section-heading.tsx`, `portal-section.tsx`, `portal-shell.tsx`, `portal-classes.tsx`, `portal-attendance.tsx`, `portal-progress.tsx`, `portal-ranking.tsx`, `portal-evaluations-dashboard.tsx`, `quick-log.tsx`, `student-nutrition.tsx`, `student-profile-view.tsx`.
- Repetición desde Ayuda: `componentes/student-profile-settings-page.tsx`.
- Pruebas: `tests/portal-tour.test.ts`, `tests/portal-tour-ui.test.mjs` (se ejecuta también la suite de servidor existente).
- Informe: este documento.

## Validación y límites

Resultados finales:

- **115 pruebas aprobadas**, cero fallos: `portal-tour.test.ts`, `portal-tour-ui.test.mjs`, `portal-tour-server.test.mjs`, `quick-log-flow.test.ts`, `portal-class-schedule.test.ts`, `portal-attendance.test.ts`, `student-profile-redesign.test.ts` y `workout-focus-flow.test.ts`. Incluyen las 32 pruebas específicas del tutorial.
- **ESLint dirigido aprobado** sobre los archivos TS/TSX/MJS modificados; se repitió sobre los últimos ajustes.
- **TypeScript aprobado**, comprobación completa de la aplicación con configuración local sin emitir archivos ni incluir los tests de Node.
- **Build de Next.js 16.2.10 aprobado**, TypeScript y 88 páginas estáticas incluidos. Se usó temporalmente un único trabajador y una raíz explícita para este worktree; `next.config.ts` se restauró al terminar.
- **`git diff --check` aprobado**.

Una primera ejecución paralela agotó la memoria del entorno. Se redujo el coste de los mensajes de aserción de JSDOM y se repitieron las verificaciones con resultado satisfactorio. No se agregaron dependencias ni se cambió la configuración permanente para resolverlo.

Las pruebas de interfaz usan el componente React real sobre JSDOM con navegación y respuestas locales. Verifican foco/teclado, anterior/siguiente, pausa/continuación, invitación incremental y repetición completa, omisión, finalización a Inicio con cookie de lectura activa, barra móvil y espera acotada de elementos ausentes. Las pruebas de servidor verifican aislamiento, concurrencia y ausencia de sincronización de puntos, misiones y logros durante lectura.

Las pruebas geométricas cubren anchos 320, 360, 390, 430 y 1280, viewport reducido/desplazado, encabezados, navegación y fallback sin solapamiento engañoso. No reemplazan una prueba visual en Android. Chrome no pudo acceder a la muestra local (`ERR_CONNECTION_TIMED_OUT`); no se cambió firewall, proxy ni configuración de red.

Antes de publicación conviene revisar en Android real los tres servicios, estados con/sin datos, claro/oscuro/automático, acentos y texto ampliado; comprobar todos los botones visibles y el desplazamiento del texto. No hubo acceso a cuentas reales ni escrituras sobre datos de producción.

## Publicación manual

No requiere migraciones, variables nuevas ni dependencias adicionales. Reutiliza la tabla y API del tutorial ya existentes en la base de `origin/main`. La prueba local de persistencia valida la migración histórica contra Postgres efímero; no aplica migraciones a una base real.

Se entrega con commit local. No se realiza push, merge ni deploy. Los cambios pendientes del worktree principal permanecen intactos.
