# Alumnos: contraste y retroceso compartido

Base: origin/main ccedba2a. Rama: codex/students-back-navigation.

## Cambios
- Tarjetas y ficha con mayor contraste, nombre y estados destacados, acento del workspace y valores ausentes sin IMC/edad ficticios. Se conserva la distribución y la corrección del botón inferior móvil.
- Causa del retroceso: las ventanas React no añadían historial; Android ejecuta WebView.goBack y recorría la ruta anterior. Se incorpora una entrada temporal compartida para la pila de ventanas, conservando el estado interno de Next y el historial real.
- KeyboardDialog, paneles rápidos del alumno, acciones flotantes y paleta usan el cierre existente. Se conserva Escape y las guardias de operación/cambios pendientes. El menú Más y el asistente de rutinas conservan su historial propio.
- El controlador excluye portal del alumno, Master y flujos de acceso/invitación. No cambia APIs, datos, permisos ni lógica de negocio. Sin migraciones ni dependencias.

## Validación
- Build de producción y TypeScript: correctos.
- 15/15 pruebas nuevas de retroceso y paneles rápidos: correctas.
- Suite focalizada ampliada: 32 correctas y dos fallos ajenos al ajuste: cargador de keyboard-navigation-ui intenta ejecutar CSS como JavaScript; aserción del roster de asistencias exige una clase focus-visible:ring-2 ausente en la base. No se modifica Asistencias para corregir esos tests.
- Lint de los archivos nuevos y hooks: correcto. Lint de los fuentes intervenidos: un error anterior en app/alumnos/page.tsx (setState en efecto al seleccionar sección según error), conservado.
- Comparación AST: callbacks JSX y llamadas fetch de Alumnos idénticos a HEAD. git diff --check correcto.
- Navegador con React y datos ficticios, 390x740: Back cierra ficha sin navegar, conserva búsqueda, cierra editor superior y respeta advertencia de cambios; segundo Back cierra solo la advertencia. Botón final visible (44 px, borde inferior 720 en viewport 740) y pulsable. Tema oscuro con acento azul.

## Límites
La prueba visual usa markup real de la ficha con subcomponentes de contenido simulados, sin cuentas ni datos de producción. No sustituye revisión integral autenticada del listado/escritorio ni prueba física de Android. Confirmar gesto nativo antes de publicar; no se modifica el binario Android. Forward/recarga no reconstruye ventanas transitorias cerradas. Ventanas propias que no usan el mecanismo compartido conservan su comportamiento existente.

No se realizó push, despliegue ni migración. Captura y logs locales en .vercel (ignorados por Git).
