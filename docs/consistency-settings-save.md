# Guardado de Seguimiento de constancia

Base: origin/main `20f0121e`. Rama: `codex/consistency-save`.

La sección Notificaciones tenía la casilla y el estado pendiente, pero omitía el componente SaveButton. Se añade «Guardar cambios» dentro del formulario existente, reutilizando su validación, persistencia, estado Guardando, confirmación y tratamiento de errores. No cambia el diseño ni el backend.

Validaciones focalizadas:
- Siete pruebas correctas: formulario React y hook de almacenamiento reales con transporte simulado, guardado y recarga de datos por remontaje en variantes móvil/escritorio, error y reintento, indicadores y listado de alumnos ficticios.
- Contrato de persistencia del endpoint existente revisado; guarda consistencyEnabled en el registro del workspace y rechaza activaciones fuera de la lista autorizada.
- Dashboard conserva StudentConsistencyCard inmediatamente antes de RankingPanel; Atención hoy no se modifica.
- Pruebas de política: bloqueo de otros espacios y ausencia de envíos sin activación global explícita.
- Declaración del piloto intacta: `cmu31fjik0000hkhg6dmmdjpy`, BM Fuerza & Funcional, notificationsEnabled=false. La guía existente requiere CONSISTENCY_NOTIFICATIONS_ENABLED=false. No se consultan ni modifican variables de producción.
- Lint focalizado y git diff --check correctos.

No se repite el build completo por tratarse únicamente de la inserción de un componente ya utilizado en la misma página. No se ejecutan migraciones ni llamadas a producción. Las pruebas de recarga usan una API simulada; queda pendiente la comprobación física tras la publicación manual. La prueba de anchos usa JSDOM sin layout: comprueba presencia y clases responsive del botón existente, no una captura del Android real.

Archivos: app/configuracion/page.tsx, tests/consistency-settings-save.test.mjs y este informe. Sin dependencias nuevas, push ni despliegues.
