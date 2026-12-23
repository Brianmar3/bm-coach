# Alta guiada de alumno con correo confirmado

Rama `codex/student-guided-signup`, creada desde `origin/main` en `20167594`. Cambios locales; no se aplicó la migración ni se publicaron cambios.

## Flujo

El formulario de invitación conserva sus siete campos y validaciones, distribuidos en tres pasos:

1. Nombre, apellido y teléfono.
2. Correo electrónico, envío del código y confirmación dentro del mismo formulario.
3. Nombre de usuario, contraseña y confirmación.

Los valores permanecen en memoria al retroceder; las contraseñas no se guardan en localStorage ni en sessionStorage. El indicador de progreso y los campos usan los componentes compartidos extraídos del onboarding ya existente. El formulario queda en el flujo normal del documento, sin una botonera fija que tape los campos con el teclado abierto; se mantienen safe areas, texto de 16 px y reducción de movimiento.

El formulario posterior al primer ingreso conserva sus campos, validaciones, guardado y navegación: fecha de nacimiento, medidas opcionales, objetivo, experiencia y salud. No vuelve a pedir los datos del alta.

## Verificación por código

- Usa Resend y el remitente ya configurados para alumnos; no necesita variables nuevas ni otro sistema de autenticación.
- Código numérico de seis dígitos generado con el generador seguro de Node. Se almacena un HMAC, nunca el código en claro. Los mensajes y las cookies no se registran en logs.
- Vencimiento de 10 minutos, cinco intentos por código y una sola confirmación. Espera de 60 segundos entre envíos del mismo navegador/invitación, incluso si se corrige el correo. Un reenvío invalida el código anterior.
- Límites persistentes adicionales: tres solicitudes de envío por correo/hora, seis por invitación/hora, veinte por origen de red/hora y treinta verificaciones por origen de red/hora. Los intentos de solicitud también consumen estos límites.
- La prueba está vinculada al correo, invitación y navegador mediante una cookie opaca HttpOnly, SameSite=Lax y Secure en producción. No se acepta una marca `verified` enviada por el cliente.
- Solo se habilita la confirmación después de que el proveedor acepta el envío. Un fallo muestra error y no habilita la cuenta ni la recuperación.
- La confirmación se consume en la misma transacción que reclama la invitación y crea la credencial. Un fallo de usuario duplicado/cupo/registro revierte ese consumo. No se admite reutilizarla, cambiar el correo confirmado o aplicarla a otra invitación.
- La cuenta creada guarda `recoveryEmail` como verificado; mantiene la unicidad global existente. Ya no requiere ir a Seguridad para verificar ese correo. Si el acceso automático falla, la cuenta queda creada y se ofrece el login normal, sin repetir el alta.
- La prueba vence también si transcurre demasiado tiempo después de confirmar. En ese caso se vuelve al paso de correo conservando los demás campos.
- Los desafíos vencidos hace más de un día se limpian oportunistamente, con una tarea como máximo diaria; al eliminar una invitación se eliminan sus desafíos.

## Compatibilidad y alcance

- Seguridad con el correo primero y el aviso único opcional de las cuentas existentes se conservan. Las cuentas creadas aquí ya tienen correo verificado y omiten ese aviso por la regla existente.
- No se cambian permisos, dominio, autenticación, Android ni PWA. No hay recuperación por teléfono.
- El registro autogestionado público sigue cerrado. La creación manual de accesos desde el entrenador conserva el procedimiento publicado: correo pendiente y validación desde la sesión del alumno. Esta mejora corresponde al formulario público de invitación completado por el alumno.
- Se reutilizan `STUDENT_RECOVERY_ENABLED`, `STUDENT_RECOVERY_RESEND_API_KEY`, `STUDENT_RECOVERY_FROM` y `STUDENT_RECOVERY_ORIGIN`. Si el correo está deshabilitado o no configurado, el alta por invitación no permite saltar la verificación y muestra indisponibilidad.

## Preparación de publicación

Migración aditiva pendiente: `20261223140000_student_signup_email_code`. Solo crea la tabla de desafíos y su relación con invitaciones, sin modificar cuentas ni rellenar datos. Antes de publicar habrá que respaldar, verificar el destino y aplicar únicamente la migración pendiente. No se hizo push, merge ni despliegue.

## Validación

108 pruebas relacionadas aprobadas: estado y retroceso del formulario, siete campos originales, correo obligatorio, código vigente/expirado, navegador e invitación correctos, cinco intentos, corrección y reenvío, uso único y concurrencia, rollback del consumo, fallos del proveedor, alta → login → onboarding para Clases/Personalizado/Mixto, Seguridad y aviso existentes. Se usaron PostgreSQL embebido y transporte de correo interceptado; sin envíos reales ni datos de producción.

Build de producción con Next.js 16.2.10/Turbopack y TypeScript aprobado, con 87 páginas estáticas. En el worktree anidado se indicó la raíz explícita temporalmente; `next.config.ts` se restauró sin cambios. ESLint de los archivos modificados aprobado.

Pendiente antes de la publicación autorizada: comprobar la recepción del código real en el entorno de prueba y la experiencia física con teclado Android. Las pruebas de interfaz locales simulan navegación, respuestas del servidor y estados; no sustituyen esa comprobación física.

## Ajustes locales: presentación y teléfono registrado

- Se conserva el alta de tres pasos y el código de correo. Se elimina el enlace redundante del pie y la flecha superior solo en este formulario. Atrás aparece desde el segundo paso; los datos se conservan ante errores. Los campos tienen una sola superficie y siguen el flujo normal del documento para el teclado móvil.
- La comparación de teléfonos acepta formatos argentinos nacionales, internacionales y prefijo local 15, espacios y guiones. No infiere códigos de área ni usa el teléfono como prueba de identidad. No se reescriben teléfonos guardados.
- Una credencial existente impide crear otra con un teléfono equivalente, incluso desde otro espacio. Una ficha sin acceso se respeta dentro de su espacio: el entrenador debe habilitarla por el procedimiento existente. Las fichas ajenas sin acceso no se vinculan ni se exponen.
- Se comprueba antes de pasar al correo y nuevamente al confirmar dentro de una transacción Serializable con bloqueo por teléfono normalizado. La habilitación manual utiliza la misma protección y excluye su propia ficha. Las respuestas no incluyen nombres, usuarios, correos ni espacios existentes.
- Verificación local: pruebas del formulario, código, invitaciones, Seguridad, aviso único, altas manuales y registro público cerrado; SQL sobre datos ficticios y carrera real de dos altas en PostgreSQL local. Sin envíos de correo ni comprobaciones externas nuevas. Lint y build de producción aprobados. La prueba física anterior se conserva; no se ejecutó otra prueba física de estos retoques.
- No hay migración nueva para estos ajustes. Sigue pendiente la migración del código de correo indicada arriba; no se consultó ni modificó producción. No se modificaron variables, ni se hizo commit, push, merge o despliegue en esta continuación.
