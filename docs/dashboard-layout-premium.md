# Personalizar inicio — Premium

Acceso: Configuración → Apariencia y personalización → Personalizar inicio (corona y etiqueta Premium). No se agregan controles al Dashboard.

Permite ordenar las ocho secciones con el asa o las flechas, ocultarlas, guardar, restablecer y salir con advertencia de cambios pendientes. El saludo, fecha, clima e indicadores superiores permanecen fijos. Restablecer modifica el borrador; hay que guardar para confirmarlo.

## Persistencia y permisos

- Preferencias en `WorkspaceMembership`, por pareja autenticada `workspaceId/userId`. El cliente no elige esos identificadores.
- Se reutiliza `loadWorkspaceTrainerPlan` y sus reglas vigentes de Premium. El servidor verifica el permiso al guardar y al calcular la distribución efectiva.
- Sin Premium se aplica el Dashboard estándar y se deshabilita el editor, conservando las preferencias anteriores. Se vuelve a consultar al recuperar el foco del navegador.
- Sin preferencias se conserva literalmente la distribución anterior. Los componentes internos de las tarjetas y sus permisos no cambian.
- Constancia conserva su API, activación, lista del piloto y bloqueo global de envíos. Mostrarla en el editor no habilita la función.
- Una revisión numérica impide sobrescribir cambios simultáneos desde otro dispositivo. Ante conflicto hay que recargar antes de guardar; el error conserva el borrador.

## Migración pendiente

`20261228120000_trainer_dashboard_layout`: agrega `dashboardLayout` JSONB nullable y `dashboardLayoutVersion` INTEGER con valor inicial 0 a `workspace_memberships`. No reescribe preferencias ni elimina historial o datos existentes.

Debe aplicarse mediante el procedimiento habitual de publicación, con respaldo y confirmación de la base de destino, antes de publicar el código. No necesita nuevas variables de entorno, servicios, tareas programadas ni dependencias. No se aplicó en Production.

## Validaciones locales

- 17 pruebas aprobadas: API autenticada y migración real en PGlite aislado, persistencia, aislamiento entre entrenadores y espacios, Premium, pérdida/reactivación, restauración, concurrencia, validación de entradas, borradores, errores, salida y retroceso.
- Arrastre con pulsación prolongada, finalización única, cancelación y pérdida de foco. Solo el asa captura el gesto; no hay bucles de desplazamiento automático ni temporizadores de avance.
- Renderer probado con tarjetas ocultas y Constancia no disponible: sin contenedores vacíos. Todas ocultas conserva los elementos fijos.
- Lint focalizado sin errores ni advertencias. TypeScript del código de aplicación aprobado. El chequeo general incluye errores preexistentes en pruebas antiguas de workspace; no se modificaron esos archivos.
- Build de producción aprobado con Next 16.2.10. Se usó una carpeta de salida local limpia para evitar un fallo de junctions de Windows; no se incluyen cambios de configuración del build.
- Comparación de las 19 funciones restantes del Dashboard contra la base: iguales, salvo finales de línea. La rama estándar conserva el JSX original.
- Revisión del editor real en navegador local con transporte simulado: móvil 320/390 y escritorio, claro/oscuro, acento azul, interruptores, flechas, guardado y bloqueo sin Premium. Sin desbordamiento horizontal.

Limitación: pendiente validación en dispositivo Android físico y comprobación final de extremo a extremo con el servidor Next y una base PostgreSQL de staging. Las pruebas de persistencia/API usaron el código real con base PGlite aislada; la revisión visual no utilizó cuentas ni datos reales.

## Archivos

- `app/configuracion/page.tsx`, `app/configuracion/inicio/page.tsx`
- `app/dashboard/page.tsx`, `app/api/admin/dashboard-layout/route.ts`
- `componentes/dashboard-layout-editor.tsx`, `componentes/dashboard-layout-editor.module.css`
- `componentes/dashboard-layout-sections.tsx`, `componentes/use-dashboard-layout.ts`, `componentes/use-dashboard-layout-drag.ts`
- `componentes/trainer-dashboard.module.css`, `lib/dashboard-layout.ts`
- `prisma/schema.prisma`, `prisma/migrations/20261228120000_trainer_dashboard_layout/migration.sql`
- `tests/dashboard-layout.test.mjs`, `tests/dashboard-layout-api.test.mjs`, `tests/dashboard-layout-ui.test.mjs`
- Esta guía.

Preparado para publicación manual. Sin push, merge, despliegue ni migración de Production.
