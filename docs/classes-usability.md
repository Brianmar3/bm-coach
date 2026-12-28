# Clases: accesos, asistencia compacta y copiado táctil

Base: origin/main `5d53934d`. Rama: `codex/classes-usability`.
Worktree: `C:\bmcoach-local\.vercel\classes-usability`.

## Resultado

- Agenda de hoy incorpora Tomar asistencia y Planificar clases dentro de la tarjeta existente.
- El menú + conserva sus acciones, usa iconos de ArezGES y se presenta por encima de la navegación inferior, con desplazamiento propio. El disparador se oculta mientras está abierto.
- Causa de los accesos fallidos: retirar la entrada temporal del menú mediante history.back podía competir con la navegación del enlace. Ahora se espera a completar el cierre antes de ejecutar el destino. Se preserva el estado de Next y la pila de ventanas. La protección de una nueva ventana se registra inmediatamente, manteniendo diferida la limpieza para Strict Mode.
- Crear clase abre el editor de planificación, incluso si la página ya estaba montada. Se consume el parámetro de acción para evitar reaperturas por recarga. Nueva evaluación abre el selector de alumno cuando no se indicó uno. Alumnos y Pagos conservan sus formularios existentes.
- Asistencias elimina el rayo y reúne identidad, fecha y horario en controles compactos. El selector de horario abre opciones con nombres completos, sin truncarlas. Los accesos de agenda, planificación e historial tienen iconos y áreas táctiles. Se conservan indicadores, filtros, buscador, alta y guardado automático. Su indicador deja de ser fijo y no cubre el listado.
- Las confirmaciones individuales continúan visibles; solo se retira la línea agregada redundante. No se cambia su lógica.
- Las pestañas desplazan al inicio únicamente al navegar mediante ellas; el historial del navegador sigue gestionando el regreso. Se conserva la separación de la cabecera global.

## Arrastre: copia, no movimiento

Se respeta la corrección del usuario: una pulsación de 350 ms activa el arrastre; mantener el dedo 650 ms en el borde lateral cambia de día. El gesto y el origen se conservan al atravesar semanas. Al soltar se abre la confirmación de copia existente; no se escribe hasta confirmarla. Cancelar o interrumpir el gesto no copia ni modifica la original.

Se reutilizan POST y sourcePlanId existentes. La selección por menú, el reordenamiento dentro del día y el arrastre de escritorio conservan su comportamiento. No se añade ninguna opción de movimiento. Se mantiene la opción de movimiento que ya existía, sin ampliar su lógica. Un bloqueo local evita dobles confirmaciones simultáneas. Las respuestas antiguas de carga semanal no reemplazan una carga posterior.

## Asignados frente a lista de asistencia

El encabezado anterior contaba asignaciones del horario semanal; los contadores usan la lista efectiva de la fecha, antes del buscador/filtros. El endpoint considera estado activo o asistencia ya registrada y sesión efectiva del alumno. Por eso ambos totales pueden diferir. Ahora se muestran separados: «4 en lista · 6 asignados al horario». No se modifican reglas ni se atribuye la diferencia concreta de las capturas a alumnos determinados: eso requeriría consultar sus registros reales.

## Validaciones

- 36/36 pruebas focalizadas correctas: cinco destinos del menú y espera de cierre, selector y fecha, acceso al editor ya montado, pila de retroceso, Strict Mode, copiado táctil entre semanas a derecha e izquierda, conservación del origen, cancelación sin escritura, una confirmación, recarga de los datos simulados y arrastre de escritorio. También pruebas existentes de asistencia, copiado, planificación y aislamiento con PGlite.
- Una ejecución más amplia detectó un fallo anterior en attendance-schedule-selection.test.ts: espera una estructura de pie del menú lateral que no coincide con Sidebar en la base. Sidebar no se modifica. La suite focalizada final excluye esa comprobación ajena.
- Lint focalizado: cero errores; permanece una advertencia anterior de next/no-img-element en Asistencias.
- TypeScript y build de producción: correctos. La configuración de raíz utilizada temporalmente para compilar el worktree se restaura; no forma parte del commit.
- Revisión en navegador local: controles a 320 y 390 px sin desbordamiento horizontal; título por debajo de la cabecera de prueba; opciones de horario completas; menú + sin disparador superpuesto; acceso al editor y regreso a la semana; planificación de escritorio a 1366 px y tema claro. Capturas en .vercel, ignoradas por Git.

## Límites reales

Las pruebas React usan las funciones y componentes reales con transporte simulado y clases ficticias; PGlite se ejecuta únicamente de forma aislada. La revisión visual usa componentes modificados reales, cabecera/navegación de prueba y contenido secundario de asistencia simulado. No sustituye una sesión autenticada completa, una prueba física del gesto en Android/WebView ni una verificación de persistencia contra Production. Los cinco destinos del menú se prueban localmente; no se crean alumnos, pagos ni evaluaciones reales. Validar esos recorridos en Android antes de publicar. El bloqueo de copia es local: no añade idempotencia de red al servidor existente.

No se modifican APIs, permisos, esquemas, finanzas, Seguimiento de constancia, portal del alumno ni Master. Sin migraciones, dependencias nuevas, variables de entorno, push ni despliegues.

## Archivos

- app/asistencias/page.tsx
- app/clases/planificacion/page.tsx
- app/dashboard/page.tsx
- app/globals.css
- componentes/attendance-class-controls.tsx
- componentes/classes-module-header.tsx
- componentes/classes-secondary-nav.tsx
- componentes/dashboard-floating-actions.tsx
- componentes/group-class-planning.tsx
- componentes/professional-evaluations-dashboard.tsx
- componentes/trainer-floating-actions.tsx
- componentes/use-touch-class-copy.ts
- lib/trainer-back-layers.ts
- lib/trainer-commands.ts
- tests/classes-usability.test.mjs
- tests/trainer-back-layers.test.mjs
- docs/classes-usability.md
