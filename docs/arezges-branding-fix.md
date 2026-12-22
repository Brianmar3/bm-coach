# Cabeceras y personalización de ArezGES

La rama parte de `origin/main` en `1485c978`, que incluye la unificación publicada. El ancho anterior se calculaba como porcentaje de la pantalla, aunque el entrenador tuviera espacio libre. La cabecera ahora toma el ancho que necesita el nombre y el lema, cede espacio a los controles y permite que el lema se distribuya en dos líneas por palabras. La altura y las dimensiones del símbolo se mantienen.

La rama de identidad oficial se activaba por el nombre ArezGES y omitía el modo Blanco o Color principal. Ahora el modo determina el símbolo y el nombre se resuelve por separado. Blanco usa un monocromo legible en ambos temas. Color principal usa el acento resuelto para el espacio. Master sigue usando la identidad oficial.

El formulario aplica los cambios sin guardar sólo en su vista previa. La cabecera del entrenador se actualiza después de una respuesta de guardado confirmada. Ante un error, la edición sigue disponible y la cabecera conserva lo aplicado. La subida y la eliminación continúan guardándose mediante su operación específica y sólo incorporan modo y URL al borrador, para respetar el nombre o color que el entrenador esté editando. Un entrenador PREMIUM puede previsualizar su archivo guardado incluso cuando otro estilo está activo.

La sincronización del alumno conserva el origen de datos autorizado por su sesión, la lectura privada sin caché y la actualización al volver al portal o cada diez segundos mientras está visible. Los alumnos sólo pueden leer el logo activo de su espacio. La API de guardado conserva las restricciones por plan.

## Verificación

- Build web completo y 25 pruebas específicas aprobadas. La batería ampliada de branding conserva tres aserciones preexistentes sobre estructura del portal y listado Master, reproducidas en la base. Se actualizó la aserción antigua de la vista previa para verificar el componente compartido.
- Chromium en 320, 360, 375, 390, 430, 768 y 1280 px en ambos temas. Cabeceras renderizadas con componentes reales y controles de ensayo. Lema completo de hasta dos líneas, y una línea en escritorio.
- Configuración real en Chromium con API simulada. Se verificaron los cuatro estilos, nombre, azul, fallo HTTP, reintento, recarga, carga de archivo y ambos restablecimientos. Las pruebas de rutas simulan sesiones de espacios distintos, acceso por plan y lectura del logo activo. No se usaron cuentas reales ni se escribió en una base de datos.
- La captura y la grabación nuevas mencionadas no estaban disponibles en este turno. Las comparativas se reconstruyeron desde la base y la versión corregida. La reproducción física en Android y la verificación con dos cuentas reales quedaron pendientes.

La app Android y la PWA cargan la web del mismo origen. La corrección se puede distribuir mediante el próximo despliegue web, sin generar otro AAB.
