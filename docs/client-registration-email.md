# Correo en el registro guiado de clientes

Base: `origin/main` actualizado en `07afffe300c53e04b1a7589da8ded89d8aa8ffbc`.
Rama: `codex/client-registration-email`.
Worktree: `C:\bmcoach-local\.vercel\client-registration-email`.

## Causa y modelo de identidad

El endpoint de correo de la invitación enviaba y verificaba códigos sin consultar las credenciales existentes. El alta intentaba asignar después `recoveryEmail`, cuya restricción única es global. Por eso podía aparecer «Correo verificado» en el paso 2 y fallar recién al crear la cuenta en el paso 3.

Se conserva el modelo actual:

- `username` identifica el acceso y es único globalmente.
- `recoveryEmail` representa un correo verificado y es único globalmente, también entre workspaces. Una credencial inactiva sigue reservando sus identificadores.
- `pendingRecoveryEmail` y los correos de contacto no prueban propiedad y no son únicos. No se convierten en identidad ni reservan una casilla. Dos direcciones pendientes iguales no vinculan cuentas; sólo una cuenta puede llegar a tener esa dirección verificada. Se conserva esta regla para que declarar el correo de otra persona no le reserve una identidad.
- El alumno se crea en el workspace y servicio de la invitación válida. No se acepta un identificador de alumno o workspace enviado por el navegador, no se reutiliza una cuenta existente y no se cambia de entrenador una cuenta.
- La normalización de correo sigue siendo `recoveryEmail`: trim, minúsculas y validación existente. No se agregan equivalencias propias de proveedores, eliminación de puntos ni reglas nuevas para alias.

## Validación anticipada y alta

`student-access-email.ts` concentra la comprobación de conflicto con un correo verificado o un usuario con ese formato. Se usa antes de enviar o verificar códigos, antes de diferir y dentro de la transacción final de alta. Los fallos no envían códigos ni revelan nombres, credenciales, workspace, estado o identificadores de otras cuentas.

El error se muestra en el paso 2, conservando todos los campos. Si el conflicto aparece después de la comprobación inicial, la creación lo vuelve a comprobar y la interfaz regresa al correo sin borrar usuario o contraseña. Se conservan la transacción Serializable, los bloqueos de teléfono/workspace, el consumo único de invitación y el índice único de correo verificado. Se añade un bloqueo por correo compartido con la verificación posterior; los conflictos del índice también se manejan sin dejar altas parciales.

La consulta sólo existe bajo una invitación válida y disponible, con origen permitido y presupuestos por red, invitación y dirección. El registro público autogestionado continúa desactivado; no se crea un buscador público de cuentas. La recuperación pública conserva su respuesta 202 uniforme. Una comprobación anticipada de disponibilidad permite inferir que los datos no son utilizables a quien tiene la invitación; se limita esa consulta y no se informa qué cuenta existe ni dónde.

## Verificar más tarde

El mecanismo independiente es la invitación aleatoria, vigente y de un solo uso, junto con una nueva credencial de usuario/contraseña y las comprobaciones finales de identidad, capacidad y workspace. Diferir no permite iniciar sesión en una cuenta existente ni enlazarla.

- El botón aparece debajo de Enviar código. El correo es opcional en esta invitación; puede quedar vacío.
- El navegador pide la comprobación del servidor y después pasa al paso 3. El modo `emailVerification: "later"` se valida explícitamente en el servidor; no se toma una marca del navegador como prueba de correo.
- Con ese modo se guarda `recoveryEmail: null` y `pendingRecoveryEmail` normalizado o null. No se consume ni se simula una prueba de correo.
- No se permite un usuario con `@` en un alta diferida. Si se usa un correo como usuario en el modo verificado, debe coincidir con el correo cuya prueba se consume. No se agrega acceso mediante un alias de correo pendiente.
- El acceso por usuario y contraseña funciona con y sin correo. El alta diferida también funciona si el proveedor de correo está deshabilitado, sin quitar límites: se reutilizan los contadores actuales, vinculados a la invitación cuando no hay configuración de envío.
- Sin el modo explícito, el servidor mantiene la exigencia anterior de código verificado, para conservar compatibilidad con clientes anteriores.
- Se marca `recoveryNoticePresentedAt` en las nuevas altas diferidas para no mostrar el aviso inicial de vinculación. No se modifica ese dato en cuentas existentes.

## Verificación posterior y recuperación

Se reutiliza **Perfil → Ajustes → Seguridad → Correo de recuperación**. La tarjeta existente muestra discretamente «Pendiente de verificación» o «Sin correo verificado», permite agregar/corregir la dirección y pide la contraseña actual para enviar el enlace.

Antes de emitir ese enlace y al consumirlo se comprueba de nuevo la disponibilidad. Se mantienen la sesión de la cuenta solicitante, la prueba de contraseña, la caducidad, la invalidación de enlaces anteriores y el consumo único. Una prueba de otra cuenta no modifica al propietario existente. La recuperación de contraseña consulta únicamente `recoveryEmail`; un correo pendiente no produce un enlace RESET.

La separación entre comprobación de casilla e identidad, y la respuesta uniforme de recuperación, se contrastaron con las guías primarias de [verificación de correo de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html) y [recuperación de contraseña de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html). No se implementó acceso por enlace de correo ni vinculación automática de cuentas.

## Datos, publicación y compatibilidad

No hay migraciones, dependencias ni variables nuevas. Se utilizan los campos e índices ya publicados. No se ejecutó ninguna actualización masiva ni se accedió a cuentas o datos de producción.

Se mantienen los tres pasos, componentes compartidos, estilos y variables de color del entrenador. Las nuevas rutas y la interfaz deben publicarse juntas. La reversión es de código; no requiere revertir esquema. Una cuenta creada sin correo seguirá pudiendo entrar con sus credenciales incluso si se revierte la interfaz a la versión anterior.

## Validación y límites

- Resultado focalizado: **107 aprobadas y 1 omitida** en registro, invitaciones, identidad, recuperación y onboarding; **34 aprobadas** del catálogo/secuencia/sincronización del tutorial y **32 aprobadas** de sus recorridos completos. Son **173 pruebas aprobadas**, sin fallos en esta selección. La ampliación de auditoría de tenant suma 4 aprobadas y los 2 fallos previos descritos abajo.
- ESLint focalizado, TypeScript y compilación final de producción con Next.js 16.2.10 correctos. El ayudante local fija la raíz del worktree y limita trabajadores; restaura `next.config.ts`, que no forma parte de la entrega.
- Casos nuevos de servidor e interfaz: correo nuevo normalizado; conflicto dentro/fuera del workspace; dirección usada como usuario; envío y diferimiento bloqueados ante conflicto; correo opcional; código exigido en el modo verificado; alta sin proveedor de correo; límites; invitación vencida; alta diferida con login real por usuario; verificación posterior desde la cuenta correcta; conflicto aparecido durante la verificación; recuperación pendiente frente a verificada; dos altas concurrentes y rollback de la invitación perdedora.
- Las pruebas de código y recuperación existentes incluyen almacenamiento SQL local, índices únicos, caducidad, intentos, consumo único y revocación. La nueva integración de rutas usa dependencias de prueba, transacciones serializadas y rollback simulado; no sustituye una prueba de carga concurrente en PostgreSQL desplegado.
- La prueba opcional de concurrencia de teléfono en un servidor PostgreSQL no se ejecuta sin `STUDENT_PHONE_TEST_DATABASE_URL`. No se configuró una base de producción para suplirla.
- Dos pruebas antiguas de `portal-invitation-tenant-audit.test.ts` fallan también en la base 07afffe3: expectativas textuales de un include de login y de una redirección de sesión que ya cambiaron. Se documentan sin modificar login, sesiones ni las pruebas para ocultar el resultado.
- Revisión visual local: formulario real a 390×844 con acento rojo personalizado, paso 2 y paso 3 al diferir sin correo; tarjeta real de recuperación a 320×640 con correo pendiente. Las respuestas fueron simuladas: no se enviaron correos ni se crearon cuentas reales. Falta la comprobación en Android físico y con entrega real del proveedor en un entorno de pruebas.

La entrega queda en un commit local limpio, sin push, merge ni despliegue.
