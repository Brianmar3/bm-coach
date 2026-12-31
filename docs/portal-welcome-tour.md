# Tutorial interactivo del portal del cliente

Implementado sobre origin/main 23aeffe3b7bb4c31944639688223482b2cf3bd93, en la rama codex/portal-welcome-tour. No se modificó el directorio principal ni se consultó o escribió Production.

## Funcionamiento

Un único motor de coach marks navega por las pantallas reales. La definición compartida contiene identificadores estables, destinos, textos y requisitos; la versión de bienvenida es welcome-v1. No se utilizan las capturas como contenido.

La invitación aparece una vez para clientes nuevos y existentes que hayan completado el alta y el cambio de contraseña. Omitir permite continuar usando el portal. Perfil incorpora «Tutorial de la app» para repetirlo. Un recorrido interrumpido conserva su paso y se ofrece continuar. Cambios de servicio, asignación de rutina, objetivo disponible o habilitación del asistente ofrecen sólo los pasos nuevos; omitir no fuerza luego a repetir las herramientas anteriores.

Los requisitos se obtienen en el servidor desde la sesión, servicio real, estado activo, rutina vigente del mismo workspace y configuración existente. Clases corresponde a Clases/Mixto activos; rutina y progreso a Personalizado/Mixto con asignación activa. Objetivo semanal requiere una misión disponible. Puntos y ranking conservan su puerta de acceso vigente. Nutrición y evaluaciones son rutas universales en el portal actual; no existe una restricción adicional de plan en sus accesos actuales. El asistente sólo se presenta con proveedor configurado, consentimiento y personalización habilitada. No se configuran ni se invocan proveedores externos durante la demostración.

Los pasos sin elemento visible se esperan hasta cinco segundos y se omiten sin marcarlos aprendidos. Se conservan los estados vacíos reales de pagos, registros, evaluaciones, agenda y progreso. Una función opcional que no cargó puede volver a explicarse mediante la repetición voluntaria.

Se utilizan dialog nativo, fondo oscurecido con hueco SVG, foco contenido, Escape, controles de 44 px, desplazamiento acotado, visualViewport, áreas seguras y movimiento reducido. Se reservan encabezado, barra inferior y controles del entrenamiento. El entrenamiento guiado abre únicamente la vista de enfoque del primer ejercicio y resalta su tabla real; no llama al inicio ni a los manejadores de guardado.

Mis registros ya no activa Clases/Rutina; (+) tiene aria-current y estado visual propio. La navegación existente de Mixto conserva su distribución.

## Persistencia y aislamiento

La tabla student_portal_tours almacena estado JSON, identificadores ofrecidos/aprendidos, pasos pendientes, paso actual y revisión, con clave primaria (studentId, workspaceId, tourKey). Los identificadores de cliente y workspace provienen exclusivamente de la sesión. No se guardan en la ficha JSON del cliente y no se depende de localStorage. El borrado del cliente elimina sus recorridos en cascada.

POST exige origen válido y sesión habilitada. La transacción Serializable y el número de revisión evitan sobrescribir avances desde otro dispositivo; un conflicto devuelve 409 para volver a intentar con el estado actualizado. El progreso no contiene información financiera ni médica.

## Demostración sin operaciones reales

Mientras el recorrido está abierto, el dialog vuelve inerte la interfaz subyacente. Una cookie de modo, de sesión y SameSite=Strict, permite que el servidor rechace escrituras de /api/portal/* (409), exceptuando el guardado del propio tutorial. No es una credencial ni otorga permisos. Se elimina al salir; la persistencia real vive en la base de datos.

Las lecturas de puntos, ranking, logros y misiones tienen una opción explícita de lectura: no sincronizan puntos, reconstruyen logros ni crean/liquidan misiones durante el recorrido. El layout omite establecer baselines en ese modo. Se pausan la acreditación visual automática y la sincronización de entrenamientos sin conexión; tampoco se guardan ni se limpian borradores de entrenamiento desde la demostración. El comportamiento habitual fuera del tutorial conserva los valores por defecto anteriores.

Las acciones normales iniciadas antes de abrir el recorrido no se deshacen. No se alteran reglas de gamificación, pagos, asistencias, ausencias automáticas ni historiales.

No se añadieron dependencias de ejecución. jsdom se añadió como dependencia de desarrollo para probar DOM, foco y teclado con React real; se validó con Node 24.18.

## Validaciones

- 26 pruebas propias aprobadas: matriz de servicios/capacidades, sin datos, invitación, omisión, reanudación, repetición, nuevas herramientas, API, origen, identidad, aislamiento y conflictos; lecturas sin escrituras; navegación, foco, teclado, elemento ausente y finalización.
- Geometría automatizada en 320, 360, 390, 430 y 1280 px, con altura reducida y teclado.
- Migración ejecutada exclusivamente en Postgres local en memoria (PGlite): creación aditiva, unicidad, separación entre clientes/workspaces y cascada.
- Prisma generate y validate locales aprobados. Validate utilizó una URL ficticia local y no abrió una conexión. Permanecen dos avisos previos de relaciones SetNull ajenas a esta tabla.
- Lint dirigido: cero errores y cero advertencias. TypeScript y build de Next/Turbopack aprobados. El build local usa un solo trabajador y raíz explícita del worktree mediante un auxiliar ignorado; next.config.ts queda intacto.
- 33/34 comprobaciones existentes adicionales aprobadas (registro rápido, paneles, actualización de misión y navegación de ranking). Una prueba heredada de tests/ranking-navigation.test.ts busca «Todavía no hay alumnos con puntos para mostrar», mientras origin/main ya contiene «clientes». Ambos archivos están intactos en esta tarea; no se modificó el ranking para satisfacer esa expresión desactualizada.

## Limitaciones y comprobación manual pendiente

El navegador de revisión no pudo abrir http://127.0.0.1:3213 (timeout). Por tanto no se afirma validación visual real en escritorio, Android o PWA. Las pruebas DOM no sustituyen esa comprobación. Antes de publicar, revisar el recorrido con cuentas de Clases, Personalizado y Mixto en móvil/escritorio, tema claro/oscuro/sistema y acento personalizado, incluyendo el teclado y la vista de enfoque. No se inició sesión en Production ni se hicieron pruebas allí.

No se ha aplicado la cadena completa de migraciones contra una copia de Production; la validación local se concentró en el DDL aditivo de esta funcionalidad.

## Publicación manual

1. Abrir este worktree en VS Code y verificar el commit y que Git esté limpio. Revisar primero las comprobaciones visuales pendientes en un entorno de prueba.
2. Instalar y generar el cliente local:

```powershell
Set-Location C:\bmcoach-local\.vercel\portal-welcome-tour
npm ci
npx prisma generate
```

3. La única migración nueva es 20261231120000_student_portal_tour. Crea una tabla y una clave foránea con cascada; no rellena ni modifica registros existentes. Aplicarla antes de habilitar el código publicado. En la terminal autorizada para la base de destino, comprobar primero qué migraciones están pendientes:

```powershell
npx prisma migrate status
npx prisma migrate deploy
```

migrate deploy aplica todas las migraciones pendientes. Si aparecen otras además de la indicada, revisar su publicación antes de ejecutarlo. No copiar credenciales al repositorio ni cambiar variables de Production para esta función. Estos comandos NO fueron ejecutados contra Production.

4. Publicar la rama manualmente desde VS Code o con el siguiente comando, revisar/integrar por el flujo habitual y desplegar manualmente:

```powershell
git push -u origin codex/portal-welcome-tour
```

No hay cron, proveedor adicional ni variable nueva que activar. La invitación se ofrece automáticamente al entrar tras publicar el código y la tabla. Si hay que revertir la interfaz, publicar el código anterior y conservar la tabla aditiva hasta decidir su retirada por separado.

5. Comprobar con cuentas de prueba: primera invitación, omisión sin reiteración, reanudación al recargar, repetición desde Perfil, cambio de servicio con sólo pasos nuevos y separación entre dos cuentas. Durante el tour, las acciones de escritura deben permanecer bloqueadas y volver a funcionar normalmente después de salir.

## Archivos del cambio

- app/api/portal/data/route.ts
- app/api/portal/quick-logs/route.ts
- app/api/portal/ranking/route.ts
- app/api/portal/tutorial/route.ts
- app/portal/(student)/layout.tsx
- componentes/achievement-celebration.tsx
- componentes/admin-notification-center.tsx
- componentes/nutrition-assistant-dock.tsx
- componentes/portal-classes.tsx
- componentes/portal-progress.tsx
- componentes/portal-ranking.tsx
- componentes/portal-section.tsx
- componentes/portal-shell.tsx
- componentes/portal-tour.module.css
- componentes/portal-tour.tsx
- componentes/quick-log.tsx
- componentes/student-nutrition.tsx
- componentes/student-profile-view.tsx
- docs/portal-welcome-tour.md
- lib/offline-training-client.ts
- lib/point-ranking.ts
- lib/portal-tour-data.ts
- lib/portal-tour-position.ts
- lib/portal-tour-server.ts
- lib/portal-tour.ts
- lib/quick-log-achievements.ts
- lib/student-points.ts
- lib/weekly-mission-data.ts
- package-lock.json
- package.json
- prisma/migrations/20261231120000_student_portal_tour/migration.sql
- prisma/schema.prisma
- proxy.ts
- tests/portal-tour-server.test.mjs
- tests/portal-tour-ui.test.mjs
- tests/portal-tour.test.ts
