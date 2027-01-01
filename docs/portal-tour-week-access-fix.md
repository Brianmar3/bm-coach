# Corrección del bloqueo de agenda del tutorial

Base actualizada: `origin/main`, `b901122a52e3b962282443c06814041826947177`.
Rama: `codex/portal-tour-week-access`.
Worktree: `C:\bmcoach-local\.vercel\portal-tour-week-access`.

## Causa reproducida

El paso 7 (`schedules`) esperaba el `summary` de **Mis horarios semanales → Ver semana**, situado después de las clases. No apuntaba a la pestaña **Próximos 7 días** que el alumno tenía disponible en la parte superior.

El desplazamiento introducido en b901122a usaba `scrollIntoView({block: "nearest"})` para objetivos fuera de pantalla. Esa alineación considera el borde físico de la ventana, pero no la barra fija inferior del portal. Un objetivo de 80 px podía quedar completamente detrás de esa barra. El localizador recortaba su rectángulo contra la barra, obtenía una altura no utilizable y mantenía Siguiente deshabilitado. Como el elemento ya estaba registrado como desplazado y la posición de la tarjeta no se consideraba superpuesta, no se corregía la alineación en las siguientes búsquedas. Reintentar repetía el mismo resultado.

No era necesario que faltasen los horarios: la agenda larga bastaba para dejar el acceso fuera de pantalla. Las pruebas anteriores simulaban esos objetivos siempre visibles y no reproducían esta geometría ni usaban la agenda real.

Se añadió una regresión que coloca el desplegable debajo del viewport y simula ambos tipos de alineación con la barra inferior fija. Falló sobre el comportamiento anterior con Siguiente bloqueado; pasa con la corrección. Es una reproducción controlada del mecanismo observado, no una ejecución instrumentada del teléfono Android.

## Corrección

- El paso enseña primero la pestaña real **Próximos 7 días** y su contenido, incluido el estado vacío. Después conserva el acceso a **Mis horarios semanales**. Se mantiene el identificador `schedules`, el progreso y la cantidad de pasos.
- El toque seguro y Siguiente abren una vista local de demostración. No ejecutan confirmaciones ni otros manejadores de escritura. La selección previa de pestaña se restaura al salir de esa vista; el desplegable también recupera su estado anterior.
- Sólo los objetivos recortados se desplazan, ahora con alineación `start` y el margen del encabezado. Se conserva la ausencia de desplazamientos para objetivos que ya tienen espacio útil.
- Las clases visibles sin permiso de respuesta proporcionan su estado real como objetivo de Confirmación. No se buscan botones inexistentes para clases suspendidas, cerradas o sin confirmación disponible.
- No hay saltos automáticos ni reinicio del recorrido. Si realmente falta un elemento durante una carga, se conservan espera, recuperación y pendiente explícito. Las fases de demostración no recargan la agenda en bucle.

No se cambian estilos del tutorial, opacidad, temas, acentos, barra de progreso, pausa, guardado ni protecciones del servidor. No hay dependencias, migraciones ni variables nuevas.

## Auditoría de referencias

| Herramientas | Condición y resultado |
| --- | --- |
| Inicio y navegación | Encabezado real y enlaces de la barra; conserva prioridad de navegación principal. |
| Objetivo semanal, asistencia e historial | Filtrados por capacidades y estados reales existentes. |
| Agenda y horarios | Pestaña explícita, contenido semanal y horarios con estado vacío. Corregida geometría detrás de la barra. |
| Confirmación | Botones sólo cuando se puede responder; estado visible de la clase o agenda vacía en los demás casos. |
| Rutina y día | Dependen de la planificación. La falta de datos durante carga no se convierte en paso aprendido. |
| Entrenamiento guiado | Se detectó que Entrenar depende de series de fuerza. Si el día cargado no tiene esas series, el tutorial destaca su resumen real y explica la indisponibilidad; no inventa el botón ni inicia actividad. La ausencia sola no activa este tratamiento. |
| Mi progreso | Se detectó que el acceso faltaba en Rutina sin planificación activa. Se reutiliza la misma tarjeta de acceso a la página existente en ese estado vacío. |
| (+), registros, historial y cargas | Acceso persistente o Clases → (+) según servicio. Se conserva el estado vacío real de Por ejercicio. |
| Cuota, historial, puntos, misión, medallas y ranking | Referencias reales y capacidades existentes; sin recálculos ni premios por la demostración. |
| Nutrición, recetas, planificación, compras y asistente | Accesos de lectura y vistas locales existentes. Se conserva el control de capacidades y la recuperación de datos. |
| Notificaciones, Perfil, información, Ajustes y Ayuda | Accesos reales y vistas de demostración existentes. El acceso manual al tutorial sigue sólo dentro de Ayuda. |

Una prueba adicional recorre las combinaciones de capacidades y compara todos los objetivos de las secuencias con atributos declarados en los componentes del portal. No usa las maquetas como fuente de validez. Este control detecta referencias sin implementación, pero no sustituye la validación visual o de estados condicionales.

## Validación

- **113 pruebas focalizadas aprobadas** de catálogo, secuencia, sincronización, servidor, agenda, asistencia, registros, perfil y teclado.
- **32 pruebas de interacción aprobadas**, incluidos los tres recorridos completos, recuperación de conexión, retorno a Inicio, geometría Android y diez combinaciones de agenda real: Clases/Mixto × programada/vacía/feriado/cerrada/servicio suspendido. Verifican que no se envíen respuestas de clase, no haya diferidos automáticos y la agenda se lea una sola vez durante las fases.
- **1 prueba de contrato de objetivos aprobada**. Total: **146 pruebas**.
- Ampliación adicional a `student-workout-view.test.ts` y `portal-progress.test.ts`: **27 aprobadas y 4 fallidas**. Los mismos cuatro fallos se reprodujeron sin esta corrección en el worktree de b901122a, que coincide con `origin/main`: expectativas antiguas de molestias, modal de finalización, sensación y forma del retorno de Rutina. No se modifican esas pruebas ni funcionalidades ajenas al tutorial. En total se ejecutaron 177 pruebas distintas: 173 aprobadas y esos 4 fallos previos.
- ESLint focalizado sin errores y compilación de producción Next.js 16.2.10 correcta, con comprobación de tipos y generación de páginas. El ayudante local limita trabajadores y fija la raíz del worktree; restaura `next.config.ts`, que no se incluye en la entrega.
- Navegador local con `PortalClasses` y `PortalTour` reales y CSS compilado: **390×844 oscuro**, agenda larga de Clases, transición **6/23 → 7/23 → 8/23**, pestaña y desplegable alcanzables con tarjetas visibles; **320×640 claro**, Mixto sin clases ni horarios asignados, apertura mediante Siguiente y toque seguro.

Los datos de agenda y la estructura exterior de la vista local son de prueba. No se utilizó una cuenta de producción ni se ejecutó esta corrección en el Android físico; esa comprobación sigue siendo necesaria en el dispositivo antes de dar por validada la publicación. No se afirma una validación completa de todas las funcionalidades en navegador a partir de esta revisión focalizada.

Entrega mediante commit local únicamente: sin push, merge ni deploy.
