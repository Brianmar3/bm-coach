# Pulido final del tutorial de bienvenida

Base: `origin/main` en `c753a40f36f29861d94966f9d456a346c1b73583`.
Rama: `codex/portal-tour-polish`.
Worktree aislado: `C:\bmcoach-local\.vercel\portal-tour-polish`.

## Evidencia y alcance

Se revisaron visualmente muestras de los tres videos proporcionados, sin volver a analizar la grabación anterior. Los videos muestran el comportamiento publicado; las pruebas previas no se tomaron como garantía visual.

| Video | Servicio | Evidencia observada |
| --- | --- | --- |
| `1000366484.mp4` | Clases | En 0 s aparece el acceso redundante sobre Perfil. En 32 s se destaca el encabezado para volver a Inicio. En 48 s y 72 s hay herramientas todavía cargando. En 80 s se ve Inicio después del recorrido. |
| `1000366489.mp4` | Mixto | La barra principal no tiene (+), que pertenece a Clases. En 70 s aparece una espera en Compras y en 80 s una espera antes de Perfil. En 90 s se ve Inicio. |
| `1000366490.mp4` | Personalizado | En 20 s el paso de (+) espera en Inicio; en 30 s aparece el acceso. En 60–70 s se repite el acceso a Nutrición. En 80 s sigue visible el acceso redundante sobre Perfil. |

Las muestras no certifican cada fotograma ni el cierre del video de Personalizado. La finalización de los tres servicios se comprobó adicionalmente con el motor real y rutas simuladas.

## Intervención

- Se retiró el botón de Perfil. El único acceso manual queda en **Perfil → Ajustes → Ayuda**.
- La opacidad del fondo pasa de 76 % a 66 %. Se conservan las variables de tema, el acento del entrenador, el diseño compacto, la barra de progreso y la pausa.
- Se prioriza el enlace de Inicio de la navegación principal sobre la marca del encabezado.
- El acceso a (+) forma parte de Mis registros: se elimina una explicación duplicada y el regreso innecesario a Inicio. Personalizado y Clases usan el acceso persistente; Mixto enseña Clases y luego su (+).
- Los recorridos antiguos detenidos en el identificador retirado continúan en Mis registros conservando su cobertura.
- Se mantiene el acceso interactivo seguro y Siguiente como alternativa. Las operaciones de negocio siguen bloqueadas; no se ejecutan los manejadores originales de escritura.
- Se evita desplazar un objetivo que ya tiene espacio visible para su tarjeta. Se conserva el ajuste cuando el objetivo está fuera de la zona útil; los cambios de altura de la tarjeta no reinician la localización ni el desplazamiento.
- Se mantienen los elementos tardíos en el mismo paso, con recuperación y pendiente explícito; no se omiten automáticamente.
- Los guardados se serializan, tienen un límite de espera y reconcilian la revisión remota antes de repetir una petición. Una respuesta perdida después de guardar no vuelve a aplicar la acción. Los fallos conservan la cola en memoria y se recuperan en orden manualmente o al volver la conexión.
- Una modificación simultánea desde otro dispositivo no se sobrescribe automáticamente.
- La invitación inicial también se conserva si falla su guardado.
- Al terminar se espera la ruta y el elemento real de Inicio. Tras 5 s se ofrece reintentar; ese tiempo no cierra el tutorial ni libera la protección.

No se agregan dependencias, migraciones, variables de entorno ni cambios a las funciones de negocio del portal.

## Validación

Pasaron **79 pruebas**: 59 de catálogo, secuencia, sincronización, servidor, perfil, teclado y Registro rápido; además de 20 pruebas de interacción del motor. ESLint focalizado y la comprobación de tipos no reportaron errores. La compilación final de producción terminó correctamente con Next.js 16.2.10, incluida la generación de las 88 páginas estáticas.

Comandos de pruebas:

```powershell
node --test --experimental-strip-types tests/portal-tour.test.ts tests/portal-tour-journey.test.ts tests/portal-tour-sync.test.ts tests/portal-tour-server.test.mjs tests/quick-log-flow.test.ts tests/student-profile-redesign.test.ts tests/portal-keyboard.test.ts
node --test --experimental-strip-types tests/portal-tour-ui.test.mjs
```

Los recorridos de Clases, Personalizado y Mixto cubren todos los identificadores disponibles para sus capacidades. Incluyen Puntos y logros, misión y medallas cuando corresponden; registros y cargas; pagos; nutrición, recetas, planificación y compras; asistente; evaluaciones; notificaciones; Perfil y Ayuda. También se prueban las variantes sin rutina, misión ni registros. La cantidad de pasos continúa dependiendo de las capacidades reales: no se fuerza la misma lista para todos los servicios.

Casos focalizados: guardado lento, conexión interrumpida, respuesta perdida después del guardado, reconexión sin reinicio, invitación interrumpida, objetivo tardío, pendientes explícitos, pausa, navegación principal y retorno a Inicio demorado más de 5 s.

Revisión visual mediante navegador local: 320×640 oscuro y 390×844 claro. Se inspeccionaron el acceso persistente de (+), la tarjeta de nuevo registro y el acceso Clases → (+) de Mixto; las tarjetas y sus controles quedaron dentro del viewport y separados del resaltado. La vista usa el componente real del tutorial y registros reales con datos de prueba; otras pantallas y estilos de contenido son una maqueta controlada, no una sesión autenticada del portal.

## Límites de la validación

- No se ejecutó la versión final en el Android físico ni contra una sesión autenticada de producción. Hace falta una comprobación manual en el dispositivo después de la publicación que realizará el usuario.
- La lentitud y los cortes se simularon en pruebas de integración. No se modificó la conexión del equipo ni se usó una base de producción.
- El avance confirmado permanece en el servidor. La cola todavía no confirmada se conserva mientras el componente está montado; cerrar la app sin conexión puede perder ese último avance no confirmado. Al reabrir se retoma el último paso confirmado, sin declararlo aprendido automáticamente.
- Los conflictos con otro dispositivo requieren pausar y reabrir para adoptar el estado remoto.
- La compilación local limita los trabajadores a uno y fija la raíz del worktree mediante un ayudante ignorado. `next.config.ts` se restaura y no forma parte del cambio.

La entrega es un commit local. No se realiza push, merge ni deploy.
