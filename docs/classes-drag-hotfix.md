# Corrección puntual de botones y arrastre táctil

Base: origin/main `92b8f8da`. Rama: `codex/classes-drag-hotfix`.
Worktree: `C:\bmcoach-local\.vercel\classes-drag-hotfix`.

## Causas y corrección

**Botones de Agenda de hoy.** La clase genérica bm-button define altura, tipografía y bordes, pero no display flex, alineación ni relleno. El JSX añadido no aportaba esas propiedades y ambos enlaces usaban la variante secundaria. Se extraen solamente esos dos enlaces a DashboardClassActions con estilos locales: icono/texto centrados en una línea, tamaños iguales, asistencia principal y planificación secundaria con borde/acento. Se utilizan las variables de marca existentes. Por debajo de 360 px se apilan para conservar la lectura y la misma altura. Los destinos no cambian.

**Arrastre.** El video muestra la previsualización mientras se recorren semanas anteriores. El fallo se reprodujo retirando el elemento táctil de origen del DOM, como ocurre al cargar otra semana. Los eventos táctiles conservan su destino original; al quedar desmontado, no alcanzan los escuchadores que solo estaban en document. El bucle perpetuo de animationFrame continuaba usando las últimas coordenadas del borde.

La prueba contra el código de origin/main falla: después de retirar el dedo del borde sobre el origen desmontado se registran cuatro avances donde debía quedar uno. La misma prueba pasa con el arreglo.

El hook escucha en captura sobre window y sobre el elemento original. Los eventos se procesan una sola vez mediante la identidad del gesto. Un único temporizador de 650 ms controla el avance; salir del borde lo cancela y cambiar de dirección reinicia la espera completa. animationFrame queda reservado a presentación/autoscroll y no gobierna los cambios de día. Cancelar limpia activación, avance, frame, previsualización y todos los escuchadores. La protección contra el clic posterior usa una marca temporal, sin otro temporizador.

Se cancela también por touchcancel, pérdida del dedo identificado, multitáctil, Escape, blur, pagehide, popstate, documento oculto y desmontaje. GroupClassPlanning desactiva el gesto al salir de la vista semanal o entrar en una operación incompatible. No se altera el procedimiento de confirmación de copia, la original ni el arrastre de escritorio.

## Validación

- 24/24 pruebas focalizadas correctas: 14 de ciclo táctil, una de botones y nueve de integración/copias/escritorio existentes.
- Se prueban mantenimiento continuo, repetición con pausa, salida del borde, inversión de dirección, liberación sobre el origen desmontado, una única copia, cancelación sin copia y nuevo gesto posterior. Después de detener cada gesto se comprueba que no queden listeners ni temporizadores/frames y se adelanta el reloj cinco segundos sin nuevos avances.
- La integración existente comprueba cruce entre semanas a ambos lados, conservación del origen, confirmación y recarga con transporte simulado. El arrastre de escritorio conserva la confirmación de copia.
- Lint focalizado limpio. TypeScript y build de producción correctos. La configuración temporal de raíz del build se restaura.
- Navegador local con el componente real: 320, 390 y 1366 px; tema oscuro/dorado y claro/azul; sin desbordamiento a 320 px. A 390 px ambos enlaces miden aproximadamente 154.4 × 45.6 px y sus centros de icono/texto coinciden; a 1366 px, 325.2 × 45.6 px, también alineados. Se comprueban los destinos `/asistencias?view=attendance` y `/clases/planificacion`.
- Capturas locales: `.vercel/dashboard-buttons-mobile.jpg` y `.vercel/dashboard-buttons-desktop-light.jpg` (ignoradas por Git).

## Alcance y límites

No se probaron gestos físicos en Android ni se accedió a Production. Las pruebas reproducen eventos táctiles reales del DOM mediante JSDOM; las de integración usan datos ficticios y transporte simulado. El reloj controlado permite comprobar los recursos pendientes y que no exista avance tras cancelar. La revisión visual usa el componente real dentro de una tarjeta local de prueba. Confirmar en el dispositivo Android antes de publicar.

Sin cambios de APIs, permisos, datos, variables persistentes, dependencias, migraciones, notificaciones ni otras pantallas. Sin push o despliegue.

## Archivos

- app/dashboard/page.tsx
- componentes/dashboard-class-actions.tsx
- componentes/trainer-dashboard.module.css
- componentes/use-touch-class-copy.ts
- componentes/group-class-planning.tsx
- tests/class-touch-lifecycle.test.mjs
- tests/dashboard-class-actions.test.mjs
- docs/classes-drag-hotfix.md
