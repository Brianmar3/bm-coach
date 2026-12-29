# Pendiente estimado del mes — Pagos

El indicador de Pagos usa exclusivamente la cuota vigente configurada del cliente activo: importe mensual y vencimiento válido dentro del mes calendario del workspace. Incluye desde el primer hasta el último día, tanto vencidos como futuros. No multiplica cuotas atrasadas ni arrastra vencimientos de meses anteriores. Los próximos cinco días siguen siendo la regla separada de «Por vencer este mes».

Se descuentan los pagos PAGADO con fecha efectiva registrados para ese cliente y el mismo vencimiento. Para registros antiguos sin vencimiento disponible se usa el período de facturación del mes. Se deduplican clientes y pagos por ID, se suman los pagos parciales y se limita cada saldo a cero; un excedente no paga cuotas de otro cliente. El momento del cobro no sustituye la asignación a la cuota.

Se reutiliza la lectura existente y aislada por workspace de Pagos, filtrando clientes inactivos antes del cálculo. No se consultan ni generan obligaciones mensuales para este indicador. Resumen mensual, su conciliación y contabilidad histórica permanecen intactos; el pendiente registrado del Dashboard tampoco cambia.

Ejemplo comprobado: cuotas vigentes íntegramente pendientes de $35.000, $30.000 y $35.000 = $100.000, sin obligaciones mensuales registradas.

Si hay cuentas sin importe positivo o vencimiento válido, se excluyen y solo se muestra «No incluye clientes sin configuración de pago». Un saldo calculable saldado muestra $0. Si todas las cuentas carecen de configuración, se muestra «No disponible»; una lista vacía muestra $0. La privacidad compartida sigue ocultando el importe.

Límite del estimado: representa la configuración vigente, no reconstruye deuda histórica ni cuotas faltantes. Si se adelantó manualmente el vencimiento al mes siguiente, esa cuenta queda fuera del mes actual. Los registros antiguos sin vencimiento solo permiten conciliar por período.

Validaciones: pruebas focalizadas del caso $100.000, cuotas a más de cinco días, cambios de mes/año, febrero bisiesto, pagos parciales/completos/anulados/duplicados, otros ciclos, datos incompletos, inactivos, aislamiento de workspaces, filtro y privacidad. TypeScript, lint y build locales.

Sin migraciones, dependencias nuevas, cambios en Production, push ni despliegue.
