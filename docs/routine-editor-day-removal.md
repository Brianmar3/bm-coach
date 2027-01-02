# Editor de rutinas y eliminación de días

Base: `origin/main` actualizado, `12079aaf5f43e1ce4bd105865a7df527d0b8e656`. Rama: `codex/routine-editor-visual`. Worktree: `C:/bmcoach-local/.vercel/routine-editor-visual`.

## Causa y corrección

La eliminación **ya estaba en la versión publicada**: `RoutineEditor.removeDay()` y el botón «Eliminar día» existían dentro de un `<details>` cerrado. Su resumen «Acciones del día» usaba `display:inline-flex`, sin el indicador nativo habitual, por lo que parecía un texto en lugar de un acceso desplegable. No había acciones por tarjeta ni confirmación de contenido.

Cada tarjeta ahora tiene un botón de tres puntos con nombre accesible y la opción «Eliminar día». El menú utiliza el componente flotante existente para evitar recortes por las columnas y sus áreas de desplazamiento. El desplegable central conserva duplicación y movimiento, y su acceso tiene un tratamiento visual reconocible.

La eliminación:

- Conserva como mínimo un día y explica por qué no se puede eliminar el último.
- Elimina un día nuevo vacío directamente. Si hay bloques, ejercicios, indicaciones, duración o un nombre personalizado, pide confirmación y enfoca inicialmente «Cancelar».
- Opera sobre la identidad del día en el editor; no confunde el día seleccionado con el que se está eliminando.
- Renumera los días y sus nombres automáticos `Día N`, conservando los nombres personalizados, IDs y prescripciones restantes.
- Selecciona un día disponible; si se elimina otro, mantiene la identidad del seleccionado.
- Pasa por `session.change` y el `DraftHistory` existente, por lo que Deshacer/Rehacer restaura el contenido completo antes de guardar.
- Actualiza vista previa, resumen y borrador desde la misma lista de días.

También está disponible en **Rutina en armado**, con confirmación y mínimo de un día. Este flujo no tenía historial de edición; se reutilizó la clase genérica `DraftHistory` existente para añadir Deshacer/Rehacer local del armado, incluyendo la eliminación. Bloques, detalles y selección se recuperan juntos. El historial es de la sesión; la copia local recuperable sigue usando el mecanismo anterior.

## Historial, asignaciones y guardado

El servidor ya diferencia la retirada de la planificación del borrado de registros históricos. Los días con sesiones, registros de ejercicios o comentarios se archivan, junto con su programación, en lugar de borrarse físicamente. Los registros de entrenamiento y progreso se conservan.

La auditoría añadió una comprobación acotada: un día con historial asociado **sólo a un bloque** también debe archivarse. La consulta existente ya cargaba esos registros; no requiere cambios de esquema. No se alteraron la lógica de entrenamiento, las asignaciones ni el guardado fuera de esta comprobación de eliminación. Se conservan las validaciones, el control de revisión concurrente, las versiones, los permisos de workspace y el tratamiento de rutinas activas.

No hay migraciones, dependencias ni variables de entorno nuevas. No se tocaron cuentas o datos de producción.

## Mejora visual

El editor principal conserva sus tres columnas en escritorio. Los estilos nuevos están limitados a su raíz mediante un CSS Module:

- Barra superior con iconos de la familia BM existente, jerarquía del nombre/estado, acciones diferenciadas e indicador de cambios locales.
- Tarjetas de días con numeración, nombre, contadores, arrastre y menú separados. Estado seleccionado con acento moderado y botón de agregado coherente con el creador.
- Campos, entrada en calor, tarjetas de bloques, ejercicios, parámetros, desplegables y estados vacíos con superficies y espaciados consistentes.
- Vista previa y resumen con pestañas claras, tablas legibles y jerarquía entre días, bloques, objetivos y parámetros. «Datos y asignación» conserva sus controles.
- Ambos paneles laterales mantienen su posición fija y el desplazamiento interno cuando se necesita. En tablet se corrigió una regla previa que convertía la lista de días en una tira horizontal dentro de la columna estrecha. Su posición fija respeta la altura real de la cabecera.
- En móvil se conserva la navegación de días y la vista previa accesible; el botón flotante es más compacto.

Se utilizan los tokens actuales de tema y workspace. Se verificaron claro/oscuro y acentos dorado/azul. El modo automático sigue recibiendo el tema resuelto por el proveedor existente. Las transiciones respetan movimiento reducido. No se modificó la biblioteca de ejercicios ni el generador PDF.

## Validaciones

| Comprobación | Resultado |
| --- | --- |
| `npm run test:routine-days` | **10/10 nuevas pruebas**: eliminación inicial/intermedia/final, mínimo, selección, confirmación de contenido, Deshacer/Rehacer, métricas, ambos formatos PDF y rutas de guardado/reapertura. |
| Regresión focalizada del editor, revisión, creación, bloques y métricas, incluyendo las pruebas nuevas | **47/47**. |
| `npm run test:routine-pdf` | **22/22**, sin cambios en el generador. |
| Batería adicional de presentación, flujo, listado y biblioteca | **60/69**. Los **9 fallos** se reproducen con las fuentes originales de `origin/main`; son expectativas anteriores ya incumplidas en la base. |
| ESLint de los archivos intervenidos y pruebas nuevas | **Correcto**, sin errores ni advertencias. |
| TypeScript de app, componentes y librerías | **Correcto**, sin errores. Las pruebas nuevas tampoco agregan diagnósticos al análisis general. |
| Build Next de producción | **Correcto**. Configuración temporal de un trabajador para los recursos locales, restaurada al finalizar. |
| ESLint general | Mantiene **52 errores y 5 advertencias preexistentes**. |
| TypeScript general | Mantiene los **59 diagnósticos preexistentes**, comparados con la base normalizando la ruta del worktree. |

Las pruebas de la ruta ejecutan sus manejadores reales PUT y GET con un adaptador Prisma en memoria y una proyección de lectura controlada. Comprueban que, tras guardar y reabrir, sólo aparecen los días activos restantes, con numeración e identidades correctas; que una rutina activa conserva su estado y asignación; y que sesiones, registros de bloque/ejercicio y comentarios no se borran. También comprueban rechazo sin workspace permitido, con revisión vencida y con cero días. **No son una prueba contra PostgreSQL/Neon real.**

### Navegador y capturas

Se montaron los componentes reales con los estilos globales, datos ficticios y guardado local de prueba:

- Escritorio **1600 × 1000**: eliminación con contenido, cancelar, primer día y último, Deshacer/Rehacer, día recién agregado vacío sin confirmación y bloqueo del último restante. Vista previa y resumen se actualizaron al mismo tiempo.
- Guardar y reabrir la vista local conservó los días restantes. La ruta PUT/GET se verificó por separado con persistencia simulada.
- En **Rutina en armado** se probaron días vacíos y con bloques, confirmación, copia, eliminación, Deshacer/Rehacer y recuperación conjunta del contenido.
- Tablet **820 × 1180**: días en columna sin desplazamiento horizontal interno. Después de desplazar el editor 1180 px, la cabecera terminaba en 130 px y el panel de días comenzaba en 146 px, respetando 16 px de separación.
- Móvil **390 × 844**: menú por día, confirmación, eliminación y Deshacer desde el menú superior; vista previa móvil con el día retirado ausente. Sin desbordamiento horizontal del editor.
- Pantalla pequeña **320 × 740**: menú, eliminación y Deshacer en el armado, sin desbordamiento horizontal.
- Se generaron y descargaron la planilla y el PDF detallado desde la vista local tras eliminar un día: ambos incluían sólo los dos días restantes, con la numeración nueva. Ambos formatos están cubiertos también por las pruebas del generador.

| Pantalla | Antes | Después |
| --- | --- | --- |
| Editor de escritorio | [Original](visuals/routine-editor/antes-editor-oscuro.jpg) | [Nuevo](visuals/routine-editor/despues-editor-oscuro.jpg) |
| Editor móvil | [Original](visuals/routine-editor/antes-editor-movil.jpg) | [Nuevo](visuals/routine-editor/editor-movil-oscuro.jpg) |

Más evidencia: [tema claro](visuals/routine-editor/despues-editor-claro.jpg), [tablet](visuals/routine-editor/editor-tablet.jpg), [resumen y paneles fijos](visuals/routine-editor/resumen-y-paneles-fijos.jpg), [confirmación móvil](visuals/routine-editor/confirmacion-movil.jpg), [armado móvil](visuals/routine-editor/armado-movil-con-menus.jpg), [Deshacer en armado](visuals/routine-editor/armado-eliminacion-deshacer.jpg), [planilla después de eliminar](visuals/routine-editor/pdf-tras-eliminar-dia.jpg), [PDF detallado después de eliminar](visuals/routine-editor/pdf-detallado-tras-eliminar-dia.jpg).

## Validación pendiente completada con PostgreSQL local

Se validó el código funcional de **c6443a1291d58ee6c2ef2d7fea362809056c0a23** contra **PostgreSQL 18.6 real**, en una base nueva `arez_day_removal_qa`, escuchando exclusivamente en `127.0.0.1:55483`. Se reutilizó el ejecutable local de pruebas, sin instalar dependencias del producto. El esquema se creó únicamente en esa base desechable. No se utilizaron conexiones ni datos de producción ni de Neon.

Prueba reproducible: [tests/routine-day-removal-postgres.mjs](../tests/routine-day-removal-postgres.mjs), ejecutada con `node tests/routine-day-removal-postgres.mjs` y `DATABASE_URL` suministrada sólo al proceso. La prueba rechaza conexiones remotas, otro puerto, otro nombre de base y bases que ya contengan workspaces. Requiere inicializar previamente el esquema existente en una base local nueva; no carga archivos `.env` ni contiene credenciales.

| Comprobación nueva contra la base real | Resultado |
| --- | --- |
| Días vacíos y con bloques/ejercicios: primero, intermedio y último | **6/6 casos correctos**. Eliminación física sólo sin historial; cascadas de planificación comprobadas. |
| Rutinas activas y asignadas con historial de sesión, sólo bloque, sólo ejercicio/series o sólo comentario: primero, intermedio y último | **12/12 casos correctos**. Día, bloques y ejercicios archivados; estado activo y asignación conservados. |
| Guardar, desconectar Prisma y reabrir mediante GET | Correcto en los **18 casos**. Identidades, numeración consecutiva, nombres personalizados y contenido restante conservados. |
| Segundo guardado y reapertura después de eliminar | Correcto en los **18 casos**; no se pierde ni se elimina posteriormente el historial archivado. |
| Comparación completa de sesiones, registros de bloques/ejercicios, series y comentarios antes/después | Sin cambios, incluidas sus claves foráneas, cargas, resultados, fechas y snapshots. |
| Comparación de todos los clientes y de cada rutina distinta de la editada | Sin cambios. Incluye controles del mismo workspace y de otro, con asignaciones e historial. |
| Escritura desde otro workspace, eliminación de todos los días y revisión vencida | **3/3 rechazos correctos**: 404, 400 y 409, sin cambios persistidos. |

Se ejecutan los manejadores reales PUT/GET, las consultas y transacciones Prisma, la validación, la serialización, el helper de renumeración y la autorización del recurso contra la base real. Sólo la identidad de la sesión autenticada es suministrada por el arnés; no se repitió la prueba de inicio de sesión/cookies ni la interfaz visual. La desconexión de Prisma antes de cada reapertura evita confundir datos locales de la interfaz con persistencia real.

Resultado: **18/18 escenarios de persistencia, 36 guardados con sus reaperturas y 3/3 comprobaciones de rechazo aprobados**. No se detectaron errores funcionales relacionados; no se modificó código del producto. La instancia de PostgreSQL de ensayo quedó detenida. Se conservaron las pruebas y verificaciones anteriores sin repetirlas.

La eliminación de días queda **lista para publicación manual dentro del alcance validado**, sin necesidad de nuevas migraciones. Esta validación cierra la limitación anterior de persistencia simulada.

## Limitaciones de alcance conservadas

La nueva comprobación es una integración de las rutas con PostgreSQL local, no una sesión completa de navegador contra Neon. No se repitieron lint, TypeScript, build ni pruebas visuales ya documentadas; sus resultados y errores preexistentes continúan siendo los informados arriba.

La validación móvil fue en navegador con tamaños de pantalla reales, no en un teléfono físico. No se modificó ni se volvió a validar la impresión o el puente Android de PDF. No hubo push, merge ni deploy; la publicación queda manual.
