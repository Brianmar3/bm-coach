# Planilla imprimible y acciones PDF en Android

Base: `origin/main`, commit `6905452797ba74333c856fdc9d50de024f0fdedd`. Trabajo aislado en `codex/routine-pdf-android`. Sin cambios de planificación, editor, paneles laterales, portal del alumno, base de datos o dependencias.

## Causa comprobada

En `1000367109.mp4`, alrededor de 7,5 s, Android muestra «La descarga no es compatible dentro de ArezGES». La app es un contenedor Capacitor que carga la web remota. El generador entrega un PDF local y el enlace anterior utiliza `blob:`. El `DownloadListener` de `MainActivity` lo envía al descargador HTTPS, cuya validación de origen rechaza correctamente ese esquema. No era un error del contenido del PDF ni de los permisos del entrenador.

El descargador HTTPS existente conserva sus restricciones. El nuevo puente `ArezPdf` recibe los bytes del documento ya generado, nunca una URL ni credenciales. Comprueba origen HTTPS de ArezGES, nombre, tamaño y validez del PDF; vuelve a comprobar el origen al abrir la acción del sistema.

## Acciones

- **Descargar PDF en Android:** selector de destino del sistema (`ACTION_CREATE_DOCUMENT`). Confirma guardado después de escribir y cerrar el archivo; cancelar no produce un éxito falso.
- **Compartir PDF en Android:** selector de aplicaciones con un `content://` de un proveedor privado y permiso temporal de lectura. El usuario elige destinatario y confirma el envío en su aplicación. No se envía nada automáticamente.
- **Imprimir en Android:** `PrintManager` con el PDF generado y orientación A4 correspondiente. La impresión completa conserva el PDF vectorial. La selección de páginas individuales se rasteriza hasta 300 dpi, una página en memoria por vez, porque no se agregó una biblioteca de edición de PDF nativa.
- **Navegadores:** descarga de archivo local, Web Share cuando admite archivos y la impresión existente mediante documento preparado desde la misma vista previa. Cuando compartir no está disponible, explica cómo usar el archivo descargado.

El puente sólo admite los dos orígenes HTTPS ya usados por el contenedor: `app.arezges.com` y `bm-training-app.vercel.app`. No acepta otros hosts, puertos, URL con usuario ni archivos arbitrarios. Máximo de 20 MB y 1000 páginas. Las copias de guardado se eliminan del caché al terminar; las de impresión al finalizar el adaptador. Las copias para compartir permanecen disponibles para la aplicación receptora y se limpian en una exportación posterior si superan 24 horas; también están sujetas a la limpieza del caché por Android.

## Publicación manual necesaria

**Requiere actualizar Android y publicar la web. Una publicación web sola no resuelve la app instalada.** Se preparó `versionCode 13`, `versionName 8.5`. Las versiones anteriores reciben una explicación para actualizar y no vuelven a enviar el `blob:` al descargador incompatible. La nueva versión sigue usando la misma web remota y autenticación.

No se generó ni publicó una entrega firmada de producción. La compilación debug se utilizó para validación, con un recurso local mínimo temporal para completar `cap sync` en este worktree nuevo; ese recurso y los archivos generados no forman parte del commit. Para la entrega Android deben usarse los recursos y el procedimiento de empaquetado habituales del proyecto. No se tocaron claves de firma.

## Planilla

Se reutiliza el generador, su paginación y las opciones existentes. Sólo cambia el formato `sheet`:

- Marca y logo dinámicos, título destacado, ficha de alumno y programa en dos columnas.
- Bandas oscuras de día, acentos del workspace, tipografía regular y negrita Noto Sans con licencia OFL existente.
- Cabeceras y bordes definidos; seguimiento de hasta seis semanas por grupo vertical y ocho horizontal, con ancho mínimo de 30 puntos para escribir. Programas mayores conservan todas las semanas en grupos adicionales.
- Indicaciones comunes de RIR, tempo y observaciones agrupadas; diferencias particulares se conservan. Los textos largos pasan a notas referenciadas sin recortar contenido.
- Fuerza, circuito, intervalos/Tabata, EMOM, AMRAP, por tiempo, libre y movilidad mantienen sus métricas específicas. Las columnas innecesarias se omiten.
- Filas completas, encabezados repetidos en continuaciones y espacio final para observaciones manuales.

La frecuencia semanal no existe como dato explícito del modelo de rutina. Se deja un campo para completarla a mano; no se inventa a partir de la cantidad de días. Fecha y duración ausentes también tienen espacio manual. No se añadieron campos ni migraciones.

La vista previa, la descarga y la preparación de impresión comparten coordenadas, fuentes, colores y logo. El PDF detallado conserva su distribución: comparación contra el generador de `origin/main` con ocho tipos de bloque, ambas orientaciones y ambos modos de color, sin diferencias en las páginas de composición.

## Validación

| Comprobación | Resultado |
| --- | --- |
| `npm run test:routine-pdf` | **22/22**. Generación, paginación, bloques, notas largas, opciones, branding, sesión y workspace, acciones nativas/navegador, cancelación y app anterior. |
| ESLint sobre archivos TS modificados y pruebas PDF | **Sin errores ni advertencias**. |
| TypeScript de app, componentes, librerías y pruebas PDF | **Sin errores**. |
| Compilación Next de producción | **Correcta**, con un trabajador para ajustarse a los recursos locales; configuración temporal restaurada. |
| Android `:app:testDebugUnitTest :app:assembleDebug` | **Correcto**. 3 pruebas nuevas de política PDF y prueba de ejemplo existente, sin fallos. |
| ESLint general de fuentes | **52 errores y 5 advertencias preexistentes**, igual que la base. El análisis sin excluir resultados generados de Gradle agrega 16 advertencias del archivo generado `native-bridge.js`; no pertenece a las fuentes del cambio. |
| TypeScript general | **59 errores preexistentes**, mismos diagnósticos que la base; únicamente varía la ruta absoluta de `jsdom`. Todos los archivos señalados permanecen idénticos a `origin/main`. |
| Regresión adicional del editor (estado, flujo, reordenamiento y revisión) | **24/26**. Dos expectativas textuales previas fallan en `routine-editor-flow.test.ts`; `app/rutinas/page.tsx` permanece idéntico a la base. No se modificó para satisfacer pruebas ajenas al cambio. |
| Navegador real, vista de 390 × 844 | Descarga de planilla genérica y detallado asignado verificada; botones visibles sin desbordamiento horizontal. La acción de compartir fue aceptada por el navegador; no se eligió destinatario ni se envió el archivo. |
| Revisión visual PDF renderizado | Ejemplos de 2, 3, 4 y 5 días; 4, 6, 8 y 13 semanas; marcas dorada y azul con logos ficticios; horizontal y blanco/negro; rutinas extensas con continuaciones. Sin filas partidas ni encabezados aislados observados. |

Las pruebas de la ruta ejecutan las protecciones de sesión y workspace con dobles controlados; no utilizan cuentas ni datos de producción. No se añadió otro endpoint ni se modificó el acceso a las rutinas.

### Evidencia visual

Datos y marcas ficticios, generados con el mismo generador y renderizados desde los PDF mediante Poppler:

- [2 días, 6 semanas, dorado](visuals/routine-pdf-android/2-dias-dorado.png): dos días en una hoja.
- [3 días, 4 semanas, azul](visuals/routine-pdf-android/3-dias-azul.png).
- [4 días, 8 semanas, horizontal y blanco/negro](visuals/routine-pdf-android/4-dias-horizontal-bn.png).
- [5 días, 13 semanas, continuación](visuals/routine-pdf-android/5-dias-13-semanas.png): evidencia de semanas 7–12 y 13.

### Pendientes físicos y límites

No hay dispositivo conectado a `adb`. Falta comprobar en Android físico, con la nueva versión instalada: guardado en Descargas y proveedor externo, cancelar/reintentar, apertura del archivo, compartir con WhatsApp/correo y sus permisos, impresión completa y por rango con el servicio de impresión disponible. La compilación y las pruebas no sustituyen esas comprobaciones.

El navegador de automatización descargó ambos PDF. Al abrir la impresión bloqueó su canal de inspección; por eso no se da por validado un diálogo de impresión completo ni una salida en papel. La impresión física tampoco está verificada. El documento preparado conserva las mismas páginas y la integración nativa compila, pero deben comprobarse los servicios y márgenes de la impresora real.

Rutinas y programas muy extensos ocupan varias páginas para mantener casilleros legibles. Las marcas de demostración no son una sustitución de pruebas con todos los logos de producción. No hubo push, merge, deploy, cambios de cuentas ni escrituras sobre datos de producción.
