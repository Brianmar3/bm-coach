# Tutorial del cliente: accesos guiados y recuperación

Base: `origin/main` en `812fd2f5fead2c065f9ad6906939251118b48f61`.
Rama: `codex/portal-tour-navigation`.
Worktree: `C:\bmcoach-local\.vercel\portal-tour-navigation`.

Este informe continúa la revisión visual anterior. El catálogo sigue compartido por Clases, Personalizado y Mixto: no se agregaron herramientas al catálogo para resolver los saltos. Cada herramienta tiene fases de acceso y explicación; la barra cuenta herramientas mostradas, no cambios de pantalla.

## Evidencia de producción

Se inspeccionaron fotogramas de la grabación `Screenrecorder-2026-12-31-12-39-34-966.mp4` (45,8 segundos). No se utilizó su audio para estas conclusiones.

| Momento aproximado | Evidencia visible |
| --- | --- |
| 00:00 | Invitación «Tenés herramientas nuevas»; el contador posterior muestra diez herramientas. Esto corresponde a un recorrido incremental, no demuestra que se eligiera el completo. |
| 00:04 | El título ya dice «Historial de asistencia» mientras sigue visible el resaltado de la barra de navegación. |
| 00:12–00:20 | Se muestra (+), luego el historial y después pagos, sin enseñar el acceso a pagos desde Inicio. |
| 00:24–00:32 | Se pasa de Planificación/Asistente a información personal sin enseñar primero Perfil. |
| 00:36 | Ayuda aparece abierta; no se enseñó la secuencia Perfil → Ajustes → Ayuda. |
| Varios momentos | Las últimas líneas de la explicación quedan parcialmente ocultas detrás del área de botones. |

No se atribuyen todas las ausencias del video al mismo defecto: algunas herramientas ya estaban ofrecidas y por eso no pertenecían a las novedades. El motor anterior también eliminaba automáticamente los objetivos no encontrados en cinco segundos y reducía el denominador. La grabación y el código se consideraron por separado; una prueba automatizada satisfactoria no se tomó como evidencia visual.

## Qué cambió

- Antes de navegar se resalta el acceso real. El alumno puede tocar esa zona o usar Siguiente; ambas acciones siguen la misma transición. Si necesita volver a Inicio para encontrar una tarjeta, primero se enseña ese regreso. Anterior conserva la continuidad de la secuencia.
- El diálogo mantiene inerte el resto de la aplicación. Un área transparente, accesible por teclado y ajustada al control visible, valida su identidad antes de navegar. Se aceptan sólo enlaces del mismo origen al destino previsto y controles locales conocidos. No se reproducen manejadores arbitrarios ni se activan formularios de escritura.
- Horarios abre el desplegable, Por ejercicio revela las métricas reales, Entrenar muestra la vista guiada sin iniciar sesión de entrenamiento, Asistente abre su panel sin enviar consultas, y la campana abre su centro sin marcar avisos como leídos. Los cambios temporales de presentación se limpian al salir.
- Las transiciones limpian el resaltado anterior y esperan el objetivo de la ruta correcta. Un objetivo tardío se recupera incluso después del aviso de espera. Reintentar vuelve a ejecutar los cargadores de lectura existentes; no reproduce formularios ni modifica datos.
- No se elimina ningún paso por tiempo agotado. Dejar pendiente es explícito y persistente. El resumen final enumera lo que falta y permite retomarlo o pausar. El servidor no acepta finalizar mientras falte cobertura de esa ejecución.
- `move` conserva el paso sin declararlo aprendido; `visit` registra que se mostró su fase final; `defer` conserva el pendiente. Se mantienen `welcome-v1`, la tabla y API existentes. Los estados anteriores se normalizan sin borrar su historial; repetir comienza una nueva cobertura.
- Si el servicio cambia durante un recorrido activo, se incorporan las herramientas nuevas conservando el identificador actual. En la invitación incremental, «Ver recorrido completo» es ahora la opción principal; «Ver novedades» queda explícito.
- La altura usa el contenido real, encabezado, botones, bordes, padding y separaciones. Se quitó el límite arbitrario de altura natural. En espacios reducidos el texto conserva desplazamiento y los controles permanecen separados. Se mantienen diseño compacto, borde fino, progreso, pausa, tema, acento y movimiento reducido.

## Tabla de herramientas y accesos

✓: disponible por modalidad; R: requiere rutina activa; C: requiere acceso activo a Clases; O: objetivo/estado semanal disponible; P: módulo de puntos habilitado por las reglas existentes. Los vacíos reales conservan las herramientas generales. No se crean clases, rutinas, pagos, evaluaciones ni registros de ejemplo.

| Herramienta | Acceso enseñado / continuidad | Clases | Personalizado | Mixto |
| --- | --- | :---: | :---: | :---: |
| Inicio | Inicio en la navegación o identidad del encabezado | ✓ | ✓ | ✓ |
| Navegación | Barra real visible en móvil o escritorio | ✓ | ✓ | ✓ |
| Objetivo semanal | Inicio → tarjeta del objetivo | O | O | O |
| Asistencia | Inicio → porcentaje / Ver detalle | C | — | C |
| Historial de asistencia | Ver detalle → selector del período | C | — | C |
| Agenda | Clases → hoy y próximos siete días | C | — | C |
| Horarios | Clases → Ver semana → primer horario o vacío real | C | — | C |
| Confirmación | Clases → botones reales o estado sin próximas clases | C | — | C |
| Rutina | Rutina en navegación → planificación o vacío real | — | ✓ | ✓ |
| Día de entrenamiento | Rutina → selector de días | — | R | R |
| Entrenamiento guiado | Rutina → Entrenar → serie de la vista guiada | — | R | R |
| Registro rápido | (+) de la navegación; en Mixto, Clases → (+) | ✓ | ✓ | ✓ |
| Nuevo registro | (+) → Mis registros → Nuevo registro | ✓ | ✓ | ✓ |
| Historial | Mis registros → vistas y filtros | ✓ | ✓ | ✓ |
| Evolución de cargas | Por ejercicio → métricas o vacío real | ✓ | ✓ | ✓ |
| Progreso del entrenamiento | Rutina → Ver mi progreso | — | ✓ | ✓ |
| Mi cuota | Inicio → Ver pagos | ✓ | ✓ | ✓ |
| Pagos y medios | Misma pantalla de cuota → historial y medios | ✓ | ✓ | ✓ |
| Puntos y logros | Inicio → Puntos y logros → resumen, misión disponible e hitos | P | P | P |
| Ranking | Trofeo del encabezado → ranking mensual | P | P | P |
| Recetas y hábitos | Nutrición → Explorar recetas → volver a Nutrición → hábitos | ✓ | ✓ | ✓ |
| Planificación y compras | Nutrición → Planificación → volver → Compras | ✓ | ✓ | ✓ |
| Asistente | Nutrición → Asistente → cuadro de consulta, sin enviar | ✓ | ✓ | ✓ |
| Evaluaciones | Evaluación en navegación → resultados o vacío real | ✓ | ✓ | ✓ |
| Notificaciones | Campana → centro de notificaciones | ✓ | ✓ | ✓ |
| Perfil y avatar | Perfil en encabezado → foto/avatar | ✓ | ✓ | ✓ |
| Información personal | Perfil → información personal y deportiva | ✓ | ✓ | ✓ |
| Ajustes y Ayuda | Perfil → Ajustes → Ayuda | ✓ | ✓ | ✓ |

El máximo de herramientas permanece en 24 para Clases, 23 para Personalizado y 28 para Mixto, sujeto a capacidades reales. Nutrición continúa dividida en tres herramientas. El número de pulsaciones depende de dónde se encuentra el alumno: los accesos intermedios son parte de la misma herramienta y no se ocultan mediante saltos de ruta.

## Seguridad y alcance

Se reutilizan las protecciones existentes de sólo lectura y de la cola offline. Las acciones habilitadas son navegación y cambios temporales de vista. Las escrituras de negocio continúan bloqueadas: consultas de IA, inicio y guardado de entrenamientos, confirmación de asistencias, hábitos, pagos, datos personales, puntos y medallas. La protección se mantiene durante el regreso final a Inicio. Sólo se persisten metadatos del tutorial.

No se modificaron permisos, cálculos, reglas de negocio ni el tutorial del entrenador. La apertura temporal de notificaciones está limitada a la audiencia del cliente. No se accedió a cuentas reales para esta validación.

## Validaciones

- Las suites seleccionadas reúnen **137 pruebas únicas**: catálogo/servicios, fases de acceso, cobertura y persistencia, API/aislamiento, seis recorridos completos con capacidades y con estados vacíos, pantalla React real de registros vacía, foco/teclado, recuperación posterior a cinco segundos, pausa, omisión, repetición, pendientes, clases, asistencias, perfil, entrenamiento, notificaciones y Nutrición.
- La ejecución conjunta inicial aprobó 135 y detectó dos comprobaciones de código fuente: una dependía del orden de atributos del enlace de Puntos y otra aún buscaba la antigua implementación de navegación de Nutrición. Se conservó el orden del enlace y se actualizó la prueba de Nutrición para comprobar la función compartida y sus rutas reales. Las suites afectadas se repitieron: Clases **32/32**, Nutrición **6/6**. Todas las pruebas seleccionadas quedaron aprobadas.
- ESLint dirigido: aprobado, incluidos los últimos ajustes.
- TypeScript de la aplicación: aprobado. **Build de Next.js 16.2.10 aprobado**, incluida su comprobación de tipos y generación de 88 páginas estáticas. Se utilizó temporalmente un trabajador y una raíz explícita para el worktree; `next.config.ts` se restauró al terminar.
- `git diff --check`: aprobado.

La muestra visual local utiliza el motor y estilos reales del tutorial y la pantalla real de registros; las demás pantallas y los datos de la muestra son un entorno de prueba, no el portal autenticado completo. Se observaron tarjetas en escritorio 1280 × 720, móvil oscuro 320 × 640 y móvil claro 390 × 844. Las muestras observadas mantuvieron texto y controles legibles. Hubo pulsaciones adicionales de Siguiente durante la sesión visual, registradas como eventos de entrada; esa sesión no se usa para certificar el orden completo ni un toque aislado. La comprobación controlada de secuencias se hizo en las pruebas de interfaz.

**Pendiente en dispositivo real:** repetir los tres servicios sobre el WebView Android publicado, con/sin datos, tema automático, otros acentos, texto ampliado, paneles de ajustes/notificaciones/asistente y carga lenta. No se certifica esa experiencia a partir de JSDOM, de la muestra local o de la compilación.

## Archivos y publicación

- Motor y estilos: `componentes/portal-tour.tsx`, `componentes/portal-tour.module.css`.
- Secuencia, estado y API: `lib/portal-tour-journey.ts`, `lib/portal-tour.ts`, `app/api/portal/tutorial/route.ts`.
- Recuperación: `componentes/use-portal-tour-retry.ts` y sus cargadores de lectura en las pantallas del cliente.
- Accesos y vistas temporales: `portal-section`, `portal-shell`, `portal-visuals`, `portal-action-card`, `portal-classes`, `quick-log`, `student-nutrition`, `nutrition-workspace`, `nutrition-assistant-dock`, `student-profile-view`, `admin-notification-center`, `portal-attendance`, `portal-progress` y `portal-ranking`, dentro de `componentes/`.
- Pruebas: `tests/portal-tour-ui.test.mjs`, `tests/portal-tour-journey.test.ts`, `tests/nutrition-dashboard.test.ts`; se reutilizan las demás suites indicadas.
- Documentación: este informe y referencia desde `docs/portal-tour-review.md`.

No requiere migraciones, variables de entorno nuevas ni dependencias nuevas. Los campos nuevos son metadatos del JSON existente. La prueba local de persistencia aplica únicamente la migración histórica a Postgres efímero, no a una base real.

Se entrega un commit local y el worktree limpio. No se realiza push, merge ni deploy. El worktree principal y sus cambios pendientes se conservan.
