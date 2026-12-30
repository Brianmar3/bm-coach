# Recuperación mínima de la frecuencia del objetivo semanal

Base: `origin/main` en `2562f4599594190589a252a0912ea6a1f0933066`.
Rama: `codex/weekly-goal-frequency-fallback`.

## Cambio

El objetivo de la semana conserva la frecuencia válida del contrato del lunes.
Si esa frecuencia es nula, la semana está abierta y existe un contrato posterior
vigente, activo, del mismo plan y espacio, se permite completar la frecuencia.
No se utilizan contratos futuros, inactivos, de otra modalidad, plan o espacio.

Se leen `planName` y el workspace del cliente junto con el historial ya existente.
La identidad comprobable disponible en ese historial es el nombre normalizado del
plan dentro del espacio. No se infiere identidad si faltan esos datos ni se heredan
metas de otro plan. No se agregan campos persistidos ni se modifica el historial.

Los clientes nuevos pueden usar su primer contrato durante la semana de ingreso;
los entrenamientos anteriores a ese contrato y los futuros no cuentan en el progreso.
El cálculo de ausencias sigue siendo independiente y conserva sus exclusiones de
altas parciales, cambios de plan y semanas con excepciones.

La visualización y la construcción de eventos de bonificación llaman al mismo
resolver con la misma fecha de referencia. Se conserva la clave única
`sports:weekly:AAAA-MM-DD`, el bono de +5 y la persistencia idempotente existente.

La recuperación solo se aplica a la semana en curso: no genera nuevos bonos para
semanas cerradas. Si un bono se ganó mientras la semana estaba abierta gracias a
esta recuperación, se conserva al cerrar la semana; los bonos históricos inactivos
no se reactivan. No se ejecutó ningún recálculo, reparación o escritura en producción.

Personalizado mantiene su objetivo de días de rutina y su política de premios.
Mixto conserva las reglas existentes de clases/rutinas: la frecuencia se resuelve
con el mismo criterio, pero no se cambia su criterio previo de bono por días
combinados ni su presentación de progreso de clases.

## Archivos

- `lib/sports-point-policy.ts`: resolución y límite de recuperación a la semana abierta.
- `lib/sports-point-data.ts`: identidad de plan/espacio y fecha de referencia de la vista.
- `lib/service-weekly-bonus.ts`: conservación de bonos de recuperación ya ganados al cerrar la semana.
- `tests/weekly-goal-frequency.test.ts`: casos de frecuencia, ingreso, futuro, modalidades, bonos e históricos.
- `tests/weekly-goal-frequency-data.test.mjs`: carga real del objetivo con repositorios simulados y aislamiento.
- `docs/weekly-goal-frequency-fallback.md`: alcance y validación.

No hay cambios en interfaz, APIs, contratos persistidos, pagos, vencimientos,
asistencias, esquema, migraciones, dependencias, variables ni lógica de ausencias.

## Validación

45 pruebas focalizadas aprobadas:

```powershell
node --test --experimental-strip-types tests/weekly-goal-frequency.test.ts tests/weekly-goal-frequency-data.test.mjs tests/sports-point-policy.test.ts tests/service-weekly-goals.test.ts tests/automatic-absence.test.ts tests/automatic-absence-integration.test.mjs
```

Cubren recuperación nulo→2, cambio válido 2→3, alta a mitad de semana, ausencia de
frecuencia, cambio de plan, contratos futuros, Clases/Personalizado/Mixto,
coherencia de la frecuencia, idempotencia del bono, preservación de bonos ya
ganados sin creación histórica, aislamiento y regresiones de ausencias.

Lint dirigido aprobado sobre los tres archivos de lógica y las dos pruebas nuevas.
`next typegen` y TypeScript de la aplicación aprobados con el esquema existente.
`git diff --check` aprobado; los archivos de ausencias, configuración y migraciones
son idénticos a la base. Las pruebas usan datos ficticios; no se consultó ni modificó
producción durante esta implementación.

No requiere migración ni variables nuevas. Tras la publicación manual se utilizará
la carga normal del portal; no ejecutar scripts de reconstrucción histórica.
