# Correo de recuperación: prioridad, aviso y nuevas cuentas

Rama: `codex/student-recovery-enrollment`, base `facaaa3a` (origin/main al iniciar). Trabajo local; no se publica ni se aplica la migración en producción.

## Comportamiento

- Perfil → Seguridad presenta primero el correo, su estado (sin verificar, pendiente o verificado), su finalidad y la opción de enviar/reenviar o corregir. El cambio de contraseña mantiene sus validaciones y queda debajo. El aviso enlaza directamente a `#correo-recuperacion`.
- En Inicio se presenta un aviso opcional con «Vincular correo» y «Ahora no». No abre un modal, no enfoca controles y se pospone con formularios enfocados, diálogos, descanso de entrenamiento, página oculta, sin conexión o con Inicio desplazado. No aparece dentro de un entrenamiento ni en otras rutas.
- La presentación se reclama atómicamente por credencial en el servidor, también con sesiones iniciadas antes del cambio. La fecha impide repetirlo entre dispositivos o tras reinstalar/borrar almacenamiento. No se depende de localStorage. Un cierre inesperado después de reclamar el aviso puede impedir verlo: se prioriza no duplicar avisos entre dispositivos. El acceso a Seguridad siempre queda disponible.
- Un correo de contacto no prueba identidad. `recoveryEmail` sigue siendo exclusivamente el correo confirmado, que solo puede pertenecer a una cuenta. `pendingRecoveryEmail` conserva una intención, no reserva ni verifica la titularidad de una dirección. La unicidad definitiva se controla al confirmar, con la restricción existente y el bloqueo de la credencial.
- Invitaciones y creación de acceso por el entrenador exigen un correo válido. El registro autogestionado, actualmente cerrado al público, mantiene ese cierre y también guarda el correo pendiente. Crear solo una ficha no exige correo.
- La verificación se solicita desde Seguridad por el alumno, con su sesión y contraseña actual. No se envían correos automáticamente al crear fichas o accesos. Las cuentas con contraseña temporal conservan el paso obligatorio de cambiarla primero. El correo pendiente queda preparado para corregirlo y solicitar la verificación después.
- Corregir o reenviar invalida las verificaciones anteriores; el correo ya confirmado continúa válido hasta confirmar el nuevo. Se conservan límites, vencimiento de 30 minutos, uso único, respuestas genéricas públicas y restablecimiento manual del entrenador. Un error del proveedor no muestra un envío confirmado.

## Migración preparada

`20261223090000_student_recovery_enrollment`: agrega únicamente `pendingRecoveryEmail` y `recoveryNoticePresentedAt` como campos nullable, con control de normalización. Sin relleno desde contactos, sin cambiar usuarios, contraseñas o sesiones. Antes de una futura publicación deberá aplicarse esta migración aditiva respaldando y verificando el destino. No se ejecutó en producción.

No cambia Android, su identificador, splash, recursos ni dominios. PWA/Android usan el mismo portal y registro del aviso en el servidor. No se implementa recuperación por teléfono.

## Validación local

Pruebas con PostgreSQL embebido (PGlite), cuentas ficticias y proveedor interceptado, sin envíos reales ni acceso a bases de producción:

- Migración conserva cuentas existentes con campos nulos y no rellena correos de contacto.
- Aviso único con dos solicitudes simultáneas desde sesiones existentes; pendiente elegible, verificado omitido; cuentas aisladas; origen/sesión requeridos; función desactivada no consume el aviso.
- «Ahora no» descarta; enlace dirige a Seguridad; se pospone ante acciones en curso y no usa almacenamiento local.
- Altas con acceso rechazan correo faltante/inválido; correo queda pendiente; ficha/contacto no se modifican.
- Corregir/reenviar invalida enlaces anteriores; confirmación única, vencimiento, duplicados verificados, revocación de sesiones y errores del proveedor.
- Regresiones relacionadas: invitación → login → onboarding en Clases/Personalizado/Mixto, registro autogestionado cerrado, validaciones de contraseña y Perfil.

Comandos:

```powershell
node --test --experimental-strip-types tests/student-recovery-enrollment.test.mjs tests/student-password-recovery.test.mjs tests/student-invitation-registration.test.mjs tests/student-invitations.test.ts tests/self-service.test.ts tests/student-profile-redesign.test.ts
npm run build
```

No se repitió el circuito real de correo ya aprobado. No se realizó prueba física nueva en Android ni despliegue de pruebas. Pendiente antes de publicar: autorización, respaldo/migración aditiva y comprobación del portal publicado.

## Resultado final

- 71 pruebas relacionadas aprobadas.
- ESLint de los archivos modificados: sin errores.
- Build de producción con Next.js 16.2.10 / Turbopack: aprobado, TypeScript y 87 páginas estáticas incluidos. En este worktree anidado se indicó temporalmente su raíz explícita, restaurando exactamente `next.config.ts` al terminar. No queda un cambio de configuración.
- El intento alternativo con Webpack encontró una importación previa de `node:crypto` desde `lib/rutinas.ts`; no se modificó ese código ajeno. El build aprobado utiliza el compilador habitual, Turbopack.
- Sin push, merge, despliegue ni migración de producción. Sin nuevas dependencias.
