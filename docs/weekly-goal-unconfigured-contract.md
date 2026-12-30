# Objetivo semanal cuando el contrato inicial no tenía plan configurado

Base: `origin/main` en `1ceb1e6f7d783a3270aa28cd02e8dfb50753f750`.
Rama: `codex/weekly-goal-unconfigured-contract`.

## Corrección

Se distingue un contrato inicial sin nombre y sin frecuencia de un contrato con
otro plan conocido. Para la nueva excepción se exige:

- Cliente activo con contrato vigente y frecuencia válida.
- `planId` persistente de la ficha presente en los planes del mismo workspace.
- Nombre del contrato vigente coincidente con el nombre del plan identificado por ese ID.
- Mismo espacio y modalidad entre contratos.
- Ningún contrato efectivo intermedio de otro plan conocido.
- Semana abierta; ningún contrato futuro o de duración nula participa.

La verificación se realiza leyendo la configuración del espacio. `verifiedPlanId`
es metadata en memoria; no agrega campos ni modifica el historial persistido.
Las metas válidas del lunes siguen fijas. La vista y la bonificación reutilizan
el mismo criterio y la misma clave única semanal existente.

Las semanas cerradas no reciben bonos nuevos por esta excepción. Los bonos activos
ya ganados durante la semana abierta se conservan al cerrarla; no se reactivan
movimientos inactivos ni se ejecuta una reconstrucción histórica.

Personalizado conserva sus metas de rutina. Mixto mantiene el cómputo previo de
días combinados para bonos y de clases para la vista; este cambio no rediseña esas reglas.
Ausencias automáticas, su allowlist y sus variables permanecen intactos.

## Prueba automatizada del caso exacto

La prueba incluye los cuatro contratos, en el orden real de vigencia/creación:

| Inicio | Fin | Estado | Nombre | Frecuencia |
| --- | --- | --- | --- | --- |
| 30/12/2026 | abierto | ACTIVE | Nuevo plan 2 dias | 2 |
| 30/12/2026 | 30/12/2026 | INACTIVE | Nuevo plan 2 dias | 2 |
| 30/12/2026 | 30/12/2026 | ACTIVE | Nuevo plan 2 dias | 2 |
| 23/12/2026 | 30/12/2026 | ACTIVE | vacío | null |

También verifica la carga del plan mediante su ID dentro del workspace, la cadena
de misión/payload/refresh/renderizado y rechazos de planes inexistentes, de otro
espacio o con nombre contractual diferente.

## Verificación obligatoria con datos reales

Ejecutada el **30/12/2026** con el código corregido de este worktree y la base de
producción. Todas las consultas se realizaron en una transacción con
`SET TRANSACTION READ ONLY`, comprobando `transaction_read_only = on`.
Los módulos de datos usaron exclusivamente ese cliente transaccional.

- Workspace: `cmubankgg003ql804turonpc8` — Súper Fitness.
- Cliente: `0734fea2-25f4-44ad-b73b-128143c2dd1e`.
- Plan verificado: `f6dacf91-78ed-400c-ad94-f28f17d97784`.
- Semana: 28/12/2026–03/01/2027.

| Comprobación | Resultado real |
| --- | --- |
| `recoveredWeeklyFrequency` | **2** |
| `sportsWeeklyGoal` | objetivo válido, target **2**, progreso **0** |
| `loadSportsWeeklyMission` | misión **ACTIVE**, target **2** |
| `weeklyMission` del payload tras celebración/refresh | **presente** |
| Condición de renderizado del componente | **true** |

Las cinco condiciones se validaron con assertions; cualquier fallo terminaba la
verificación con error. No se invocó el GET del portal, que puede reconciliar puntos:
se reprodujo su cadena de cálculo y entrega con las funciones reales bajo la
protección de solo lectura. No es una comprobación visual de una versión publicada:
el código corregido todavía requiere publicación manual.

## Archivos y comprobaciones

- `lib/sports-point-policy.ts`
- `lib/sports-point-data.ts`
- `lib/service-weekly-bonus.ts`
- `tests/weekly-goal-frequency-data.test.mjs`
- `tests/weekly-goal-unconfigured.test.ts`
- `docs/weekly-goal-unconfigured-contract.md`

55 pruebas focalizadas aprobadas, incluyendo el caso exacto, metas válidas del lunes,
contratos futuros/sin vigencia, otros planes/workspaces, bonificaciones únicas,
preservación histórica y regresiones de ausencias.
Lint dirigido, `next typegen`, TypeScript de la aplicación y build local aprobados.
`git diff --check` aprobado. Los archivos de ausencias, historial contractual,
cron, esquema, dependencias y configuración son idénticos a `origin/main`.

No hay migraciones, cambios visuales, nuevas dependencias ni variables nuevas.
No se modificaron datos de producción, pagos, vencimientos, asistencias o puntos.
Sin push ni despliegue.
