# Creación de rutinas: mejora visual

Base: `origin/main` actualizado, `b7d84acadbbd429261c8399acbeaecabe1739c1f`. Rama: `codex/routine-creation-visual`. Worktree: `C:/bmcoach-local/.vercel/routine-creation-visual`.

## Cambios

- Tarjetas de origen compactas con iconos de la familia BM existente, jerarquía tipográfica y tratamiento destacado de «Con bloques». «Desde clase completa» tiene una superficie y acceso propios, conservando su navegación.
- Biblioteca sugerida y personal con tarjetas en tres, dos o una columna según el ancho disponible. Nombre, cantidad, nivel disponible y categoría están separados; los ejercicios tienen una vista resumida y conservan la consulta completa existente. No se inventan niveles para los bloques personales.
- Pestañas, búsqueda y accesos de creación/gestión con el mismo lenguaje visual. Se eliminan los límites de altura y barras internas de las listas: el desplazamiento principal queda en la ventana.
- Días en una columna lateral en escritorio y una grilla superior en móvil. Bloques en armado con ejercicios enumerados, acciones compactas, copia del día y acceso al editor conservados. Nuevo tratamiento del día vacío.
- Bordes, superficies, foco visible y transiciones suaves con los tokens actuales. Se respeta movimiento reducido. Los colores provienen del workspace; los temas claro/oscuro y el modo automático siguen utilizando la resolución de tema existente.

El alcance de producto se limita a `componentes/routine-creation-dialog.tsx` y su nuevo CSS Module. No cambian editor, paneles sticky, datos, validaciones, navegación, persistencia, asignaciones, permisos, PDF, API ni base de datos. No hay nuevas dependencias, controles ficticios o migraciones.

## Conservación del comportamiento

Comparación de código contra la base: los **52 manejadores de eventos** permanecen idénticos. También permanece idéntico todo el cuerpo previo al renderizado de `RoutineCreationDialog`: estados, efectos, recuperación, guardado local, transiciones y funciones de agregado, copia, reemplazo y eliminación. El nuevo componente `BlockVisual` sólo presenta información existente.

## Validaciones

| Comprobación | Resultado |
| --- | --- |
| Pruebas de creación, bloques sugeridos, reordenamiento y estado del editor | **26/26**. Incluyen inserciones independientes, vuelta del editor con prescripción editada, copia sin datos personales y validación de una rutina con varios bloques. |
| ESLint del componente modificado | **Correcto**, sin errores ni advertencias. |
| TypeScript de app/componentes/librerías | **Correcto**, sin errores. |
| Build Next de producción | **Correcto**. Se limita temporalmente a un trabajador para los recursos locales; la configuración original queda restaurada. |
| ESLint general | Mantiene **52 errores y 5 advertencias preexistentes** fuera del componente modificado. |
| TypeScript general | Mantiene **59 errores preexistentes**. Diagnósticos idénticos a la base, normalizando la ruta del worktree; todos los archivos señalados están sin cambios. |
| Comparación de comportamiento | Manejadores y lógica previa al JSX idénticos a la base. |

Comando de pruebas:

```powershell
node --test --experimental-strip-types tests/routine-creation.test.ts tests/suggested-training-blocks.test.ts tests/routine-block-reorder.test.ts tests/routine-editor-state.test.ts
```

### Revisión en navegador

Se monta el componente real, con los estilos globales y sus tokens, en una vista local de pruebas con datos ficticios y catálogo de ejercicios existente. No se accede a cuentas ni se guardan rutinas en producción.

- Escritorio **1440 × 1000**: biblioteca de tres columnas y días laterales.
- Tablet **820 × 1180**: biblioteca de dos columnas.
- Móvil **390 × 844**: una columna, temas claro y oscuro, acentos dorado y azul. Ancho de página 390 px, sin desplazamiento horizontal. Sin listas con desplazamiento vertical anidado.
- Móvil pequeño **320 × 740**: catorce días accesibles, selección del último y límite de agregar/copiar deshabilitado. Ancho de página 320 px. La numeración de ejercicios tiene ancho reservado para impedir que «04» se parta en dos líneas.
- Acciones comprobadas: agregar directamente y desde la vista previa, búsqueda, consulta del bloque, duplicar bloque, copiar día, agregar día vacío, copiar un día de otra rutina, cambiar de origen, abrir los accesos personales, creación desde cero y copia de rutina. El acceso a clase completa conserva su pantalla y su estado sin opciones cuando no hay clases en el conjunto de prueba.
- Continuar al editor conserva los datos armados: se comprobó la entrega de tres días con `[2, 2, 1]` bloques. Después de recargar se recuperó el borrador con esos contenidos. Las acciones de creación/gestión y entrada al editor se verifican hasta sus callbacks en esta vista local; no se prueban escrituras reales en servidor.

No se hizo una prueba en un dispositivo físico ni una nueva prueba integral de guardado/asignación contra la base de datos. Son operaciones fuera del alcance visual; sus implementaciones permanecen intactas. El modo automático no se redefine: recibe los mismos tokens resueltos por el proveedor de tema existente.

## Capturas comparativas

Mismo componente y datos de demostración antes y después:

| Pantalla | Antes | Después |
| --- | --- | --- |
| Inicio, escritorio oscuro | [Antes](visuals/routine-creation/antes-inicio-oscuro.jpg) | [Después](visuals/routine-creation/despues-inicio-oscuro.jpg) |
| Armado, escritorio oscuro | [Antes](visuals/routine-creation/antes-armado-oscuro.jpg) | [Después](visuals/routine-creation/despues-armado-oscuro.jpg) |
| Inicio, móvil oscuro | [Antes](visuals/routine-creation/antes-inicio-movil-oscuro.jpg) | [Después](visuals/routine-creation/despues-inicio-movil-oscuro.jpg) |

Más ejemplos: [inicio claro azul](visuals/routine-creation/despues-inicio-claro-azul.jpg), [biblioteca personal clara](visuals/routine-creation/despues-biblioteca-personal-clara.jpg), [tablet](visuals/routine-creation/despues-biblioteca-tablet.jpg), [biblioteca móvil oscura](visuals/routine-creation/despues-biblioteca-movil-oscura.jpg), [armado móvil claro](visuals/routine-creation/despues-armado-movil-claro.jpg), [estado vacío](visuals/routine-creation/despues-vacio-oscuro.jpg).

Sin push, merge ni deploy. Los cambios locales ajenos del repositorio principal no se modificaron.
