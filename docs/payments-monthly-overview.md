# Pagos: resumen mensual

## Alcance

- Cobrado y cantidad de pagos: pagos PAGADO según paidDate dentro del mes calendario de la zona horaria del workspace. Sin zona válida se conserva el valor predeterminado de Argentina.
- Por vencer este mes: conserva la ventana existente de cinco días y la limita al último día del mes. El filtro general «Vencen pronto (todos los meses)» sigue disponible.
- Vencidos conserva deudas anteriores. Los estados originales de las cuentas no cambian.
- Orden: vencidos, próximos vencimientos del mes, sin configuración/sin pagos y resto. Los vencimientos futuros permanecen en el listado.
- Los indicadores de cuentas y el pendiente consideran clientes activos, como el listado existente. Los cobros incluyen recibos reales aunque actualmente el cliente esté inactivo.

## Pendiente registrado

Se reutilizan MonthlyStudentObligation del período y la conciliación existente con pagos asignados mediante billingPeriod. Solo se incluyen obligaciones no anuladas cuyo vencimiento pertenece al mes; los pagos duplicados por ID no se suman dos veces. Un sobrepago no genera un saldo negativo ni se convierte automáticamente en crédito de otro cliente.

No se generan obligaciones, deudas ni pagos. No se deducen importes desde la tarifa actual para sustituir registros faltantes. El indicador muestra el saldo conocido de las obligaciones válidas, aunque existan cuentas excluidas. Se identifica como «Cálculo parcial» y detalla cantidades reales por motivo: sin configuración de pago, sin obligación mensual, importe inválido o fecha inválida. No se excluye una obligación válida por la configuración actual del cliente. Si existen exclusiones y ninguna obligación mensual calculable, muestra «No disponible»; si las obligaciones calculables están saldadas, muestra $0 (parcial cuando corresponda). Sin clientes ni exclusiones el saldo es $0. No requiere migración.

El campo heredado estimatedOutstanding conserva el tipo numérico y contiene únicamente el subtotal registrado; la nueva interfaz usa pendingThisMonth, que admite null solo si no hay obligaciones calculables y existen exclusiones. pendingExclusions informa cada motivo sin duplicar clientes.

## Dashboard y privacidad

Cobros comparte período, zona horaria y pendiente con Pagos. Atención hoy mantiene su ventana diaria existente de tres días, incluso si cruza de mes; no se alteraron sus criterios ni las otras secciones. La actualización al cambiar de fecha usa foco/visibilidad y comprobación periódica. En Pagos se difiere mientras hay formulario, historial o guardado abierto para preservar el trabajo pendiente.

El control compartido de privacidad oculta cobrado, pendiente, importes de filas e historial. Los campos de un formulario de edición explícita mantienen su funcionamiento anterior.

## Validación

- 7 pruebas de reglas/lectura/privacidad: límites de mes, diciembre-enero, febrero bisiesto, zona horaria y DST, obligaciones reales, pagos parciales, duplicados, deudas anteriores, clientes inactivos y aislamiento de workspaces.
- 6 pruebas de interfaz: filtros/orden, privacidad persistida, cobertura incompleta, formulario existente y actualización posterior al pago, cambio de fecha con borrador abierto.
- ESLint focalizado: aprobado.
- TypeScript de aplicación: aprobado; build Next.js con su validación de tipos: aprobado.
- Revisión visual local con datos ficticios del componente real: escritorio y móvil (390/320 px), claro/oscuro, acento dorado y azul, filtro mensual y falta de cobertura.

No se usó la base de Production. Pendiente una comprobación en Android físico con la aplicación completa después de la publicación manual; la revisión local utiliza una envoltura de prueba y no reproduce la navegación nativa completa.

Sin dependencias, migraciones ni variables de entorno nuevas. Sin push ni despliegue.

## Corrección del cálculo parcial

Validaciones focalizadas adicionales: mezcla de obligaciones vencidas y futuras dentro del mes completo, fin de mes y febrero bisiesto, exclusión del mes siguiente, pagos parciales y duplicados, cuentas ajenas, motivos reales de exclusión y cero conocido frente a ausencia de obligaciones calculables. Pruebas de interfaz comprueban texto parcial, filtro accionable y privacidad. No se modifican los demás indicadores ni las fechas o mecanismos de registro.
