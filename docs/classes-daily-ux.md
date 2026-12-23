# Clases: agenda diaria y navegación compacta

Worktree: `C:\bmcoach-local\.vercel\classes-daily-ux`.
Rama: `codex/classes-daily-ux`.
Base: `origin/main` actualizado al iniciar (`c5b8ede1fe998c6f3850262bca664edbb27e2a4b`).
Trabajo sin commit ni staging, para revisión y publicación manual desde VS Code.

## Cambios

- Cabecera compacta y tres accesos visibles: Agenda, Planificación y Asistencias. Se elimina la necesidad de desplazar horizontalmente las pestañas.
- La agenda abre en hoy (zona horaria argentina). La semana lunes-domingo permite seleccionar día, avanzar/retroceder y volver a hoy. Indica horarios activos y días suspendidos; también se puede seleccionar una fecha concreta.
- Las ocurrencias del día se muestran cronológicamente, antes de la gestión semanal. Cada clase tiene asistencia directa con su horario/fecha y acceso a la planificación de esa fecha. Estado, cupo y confirmaciones se muestran por separado. La confirmación de un alumno nunca registra presencia.
- Los horarios recurrentes conservan edición, asignación, activación, suspensión, copia y arrastre en una sección desplegable. Los recuentos pasan al resumen de esa sección. Las opiniones siguen disponibles en otro desplegable. No se eliminaron esas funciones.
- Detalle de ocurrencia por el botón de acciones, con el editor puntual existente. Se oculta Crear horario mientras ese detalle está abierto y el modal queda por encima de la navegación móvil.
- Planificación muestra una semana compacta con recuentos, días pendientes y acceso al día seleccionado. En móvil se puede desplegar toda la semana para las operaciones entre días; en escritorio ancho se muestran los siete días. Nueva clase desde Mi semana abre el editor con la fecha seleccionada; desde Biblioteca conserva la creación en biblioteca. Se mantienen biblioteca, clases completas, borradores, reordenamiento, copia y variantes.
- En asistencia, los contadores filtran en un toque y permiten quitar el filtro repitiendo el toque. Los enlaces a Agenda, Planificación e Historial están al inicio. El historial deja de presentar encima el formulario diario. El resumen de confirmaciones se distingue de las marcas del entrenador.
- Se mantiene el guardado automático, el bloqueo de doble interacción, la confirmación antes de sobrescribir estados en el registro masivo y el rollback visual al fallar. Los contadores sticky se ubican debajo de las dos cabeceras existentes.
- Los componentes nuevos usan las variables de superficie, texto y marca del workspace. No se modifica la configuración de branding, el logo ni la lógica de planes.

## Validaciones

Video revisado: `1000360124.mp4` (aproximadamente 62 segundos). Se observaron la cabecera y métricas anteriores a las clases (0–13 s), los recorridos extensos por días y biblioteca (18–25 s) y los accesos a asistencia/historial/detalle (31–56 s). No fue necesario analizar el audio.

Comando local:

```powershell
node --test --experimental-strip-types tests/classes-agenda.test.mjs tests/attendance-roster-view.test.cjs tests/attendance-schedule-selection.test.ts tests/group-class-planning.test.cjs tests/class-plan-order.test.cjs tests/class-plan-drag.test.ts tests/weekly-class-batch.test.cjs tests/class-day-suspensions.test.mjs tests/classes-attendance-flow.test.ts
```

Resultado: **33 aprobadas, 1 fallo previo**. Incluye las seis pruebas nuevas de fechas, selección y navegación semanal, orden cronológico, destinos de asistencia/planificación, filtros, guardado individual/grupal, confirmación de sobrescritura y rollback sin alterar respuestas, y asignación de la fecha correcta y la clave de borrador independiente al crear desde Mi semana o Biblioteca. Las pruebas existentes cubren selección de horario, planificación, orden, arrastre, altas semanales y suspensiones, con datos locales ficticios/PGlite.

El fallo de `tests/attendance-schedule-selection.test.ts:43` exige una cadena antigua en `componentes/sidebar.tsx`. Ese archivo es idéntico a HEAD, y la cadena tampoco está en HEAD. Evidencia local: `.vercel/sidebar-baseline.json`. No se amplió el trabajo al Sidebar para hacer pasar esa comprobación de texto.

ESLint de los archivos modificados: **0 errores**, con el aviso anterior del `<img>` del avatar en Asistencias. Build completo Next.js 16.2.10/Turbopack y comprobación TypeScript incluida: **aprobados**. La raíz de compilación se especificó temporalmente por tratarse de un worktree anidado y `next.config.ts` se restauró.

Revisión visual y de navegación local con componentes reales y datos ficticios: agenda a 320, 390 y 1440 px; modo oscuro y claro; marca oficial y una marca azul de prueba; día sin clases, navegación semanal y retorno a hoy; acceso a la planificación de la fecha seleccionada, apertura del editor de ese día y biblioteca; presentación de asistencia y separación de confirmaciones. No se observó desbordamiento horizontal. La primera clase completa quedó visible sin desplazarse en 390×844.

Las APIs de ese arnés son respuestas locales de prueba, sin credenciales ni conexiones a bases reales. El shell de prueba y la subvista de clases completas están simplificados; los editores/servicios no modificados se validan además mediante las pruebas existentes. No se afirma una prueba completa de extremo a extremo en la aplicación instalada.

Capturas locales (no se incluyen en el código de la aplicación): `.vercel/classes-mobile-dark.jpg`, `.vercel/planning-mobile-dark.jpg`, `.vercel/attendance-mobile-dark.jpg`, `.vercel/classes-desktop-light.jpg`.

## Archivos modificados

- `app/clases/page.tsx`
- `app/clases/planificacion/page.tsx`
- `app/asistencias/page.tsx`
- `app/globals.css`
- `componentes/classes-module-header.tsx`
- `componentes/classes-secondary-nav.tsx`
- `componentes/classes-week-navigation.tsx` (nuevo)
- `componentes/classes-agenda.module.css` (nuevo)
- `componentes/class-occurrence-admin.tsx`
- `componentes/group-class-planning.tsx`
- `lib/classes-agenda.ts` (nuevo)
- `tests/classes-agenda.test.mjs` (nuevo)
- `tests/classes-attendance-flow.test.ts`
- `docs/classes-daily-ux.md` (nuevo)

## Límites y estado

No requiere migración, variables ni dependencias nuevas. APIs, permisos, esquema, registros y portal del alumno no se modificaron. No se hizo commit, push, merge, despliegue ni operación sobre Production.

Pendiente antes de publicar: revisión del usuario, prueba física en Android y una comprobación integrada de clases reales en un entorno de prueba autorizado. Sigue pendiente la expectativa antigua del Sidebar indicada arriba.
