# Dashboard del entrenador: jerarquía y movimiento

## Entrega

- Rama: `codex/trainer-dashboard-premium`.
- Worktree: `C:\bmcoach-local\.vercel\trainer-dashboard-premium`.
- Base actualizada de origin/main: `103c929dc53991a6bb3cc88cd342f263228c833d`.
- Sin migraciones, dependencias nuevas, push, merge ni despliegue.

## Cambios

Bienvenida compacta, fecha más visible e iconos meteorológicos derivados de las condiciones reales que ya devuelve el proveedor. Se conserva el fallback cuando el clima no está disponible. No se cambia ubicación, proveedor ni frecuencia de consulta.

Métricas con contadores de 420 ms, valores finales accesibles y espacio reservado; asistencia con indicador fluido. Prioridades con colores semánticos, agenda tipo línea temporal, confirmaciones separadas de los presentes, importes y gráficos con mayor jerarquía, filas de alumnos con feedback y top 3 en podio compacto. Se conservan todos los enlaces y acciones existentes.

El aviso de pagos registrados de Atención hoy respeta ahora el mismo control de ocultar importes que Cobros. La preferencia continúa usando el mecanismo existente por entrenador y workspace; no se modifica el componente compartido de privacidad. No se animan importes ocultos ni se dejan cifras sin máscara en títulos, etiquetas accesibles, opciones o detalles.

Los estilos están aislados en un módulo CSS del Dashboard. El sistema de entrada observa cada tarjeta una sola vez; las actualizaciones de contadores se limitan a cambios del valor. Las animaciones meteorológicas tienen un número finito de repeticiones. Los contadores cancelan sus cuadros al desmontarse, al ocultarse la página o al cambiar la preferencia de movimiento. Se respeta prefers-reduced-motion; no hay retrasos de interacción ni temporizadores de consultas adicionales.

## Archivos

- `app/dashboard/page.tsx`
- `componentes/dashboard-motion.tsx`
- `componentes/trainer-dashboard.module.css`
- `lib/dashboard-presentation.ts`
- `tests/fixtures/trainer-dashboard.mjs` (datos ficticios, exclusivamente para pruebas)
- `tests/trainer-dashboard-presentation.test.mjs`
- `docs/trainer-dashboard-premium.md`

## Validaciones

- 37/37 pruebas aprobadas: nuevas pruebas de presentación, privacidad, contadores, límites de progreso, condiciones meteorológicas y estados vacíos, junto con las pruebas existentes de dashboard-read-model, weather y ranking-navigation.
- Lint de todos los archivos JS/TS/TSX nuevos o modificados: aprobado sin errores ni advertencias.
- TypeScript de aplicación: aprobado. Build final de producción aprobado, incluida comprobación de tipos y generación de las 87 páginas.
- Comparación AST con la base: todos los callbacks JSX y llamadas fetch del Dashboard permanecen iguales; funciones money, showDate y responseError intactas.
- Sin cambios en APIs, modelos de datos, cálculos financieros, permisos, Prisma, portal alumno, Master, otros módulos, estilos globales, cabecera global, navegación inferior, botón flotante ni componentes compartidos de identidad y privacidad.
- Revisión local de los componentes reales con datos ficticios: 320 y 390 px móvil, 1440 px escritorio; temas claro y oscuro, resolución de sistema y marca azul personalizada. Sin desbordamiento horizontal. Estados vacíos, contraste, actualización de métricas, clima, selección de día de cobro, apertura de detalles y ocultamiento de todos los importes comprobados.
- En la actualización de asistencia del 35% al 60%, el bloque de métricas mantuvo su altura de 102.94 px a 390 px de ancho.
- Capturas locales, fuera del commit: `.vercel/dashboard-mobile.jpg` y `.vercel/dashboard-desktop-light.jpg`.

## Límites y publicación

La revisión visual se realizó en una galería local que renderiza los componentes reales con adaptadores de datos y privacidad ficticios. No se accedió a producción, no se modificaron cuentas reales ni se comprobó nuevamente la persistencia de la preferencia compartida (su implementación quedó intacta).

No se realizó una prueba física de Android ni una medición de FPS en el dispositivo. Se verificaron el diseño responsivo y las medidas de rendimiento del código: animaciones breves, sin bucles perpetuos, sin estado React por cada cuadro, cancelación de tareas y estilos aislados. La preferencia reduced-motion se valida por código/pruebas; no se cambió la configuración del sistema del usuario para probarla.

No se infieren estados de clase en curso o finalizada: el resumen actual no entrega un estado confiable actualizado para hacerlo sin riesgo de información obsoleta. Se mantienen horarios y estados de confirmación/asistencia reales.

La publicación requiere únicamente integración y despliegue web manual. No hay cambios nativos ni migraciones. Conviene una comprobación visual física en Android antes de publicarlo.
