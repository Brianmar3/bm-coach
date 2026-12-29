import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import ts from "typescript";
import { searchStudents } from "../lib/student-search.ts";
import { isActivePainReport, routineTrainingLocation } from "../lib/routine-follow-up-filters.ts";
import { routineArrowDirection, routineControlNeedsScroll } from "../lib/routine-keyboard-navigation.ts";
import { routineStatusCounts, routinesForStatusSection } from "../lib/routine-list-organization.ts";
import { shouldEnterAdvance } from "../lib/trainer-keyboard-interactions.ts";
import type { TrainingRoutine } from "../types/gestion.ts";

const page = readFileSync(new URL("../app/rutinas/page.tsx", import.meta.url), "utf8");

test("el buscador de asignaciones filtra nombre, apellido y tildes con máximo ocho", () => {
  const students = [
    { id: "1", firstName: "Ángela", lastName: "Pérez" },
    { id: "2", firstName: "Bruno", lastName: "Pereyra" },
    ...Array.from({ length: 10 }, (_, index) => ({ id: `x${index}`, firstName: "Alumno", lastName: `Prueba ${index}` })),
  ];
  assert.equal(searchStudents(students, "angela", []).map((student) => student.id).join(), "1");
  assert.equal(searchStudents(students, "perez", []).map((student) => student.id).join(), "1");
  assert.equal(searchStudents(students, "alumno", []).length, 8);
  assert.equal(searchStudents(students, "", []).length, 0);
  assert.equal(searchStudents(students, "angela", ["1"]).length, 0);
});

test("la selección admite varios alumnos con búsqueda, conteo y limpieza", () => {
  const assignment = page + readFileSync(new URL("../componentes/student-assignment-options.tsx", import.meta.url), "utf8");
  for (const text of ["Asignar alumnos", "Buscar alumno", "No se encontraron alumnos", "Seleccionados:", "Limpiar"]) assert.match(assignment, new RegExp(text));
  assert.match(page, /searchStudents\(students, query, \[\]\)/);
  assert.match(page, /<StudentAssignmentOptions students=\{visible\}/);
  assert.match(readFileSync(new URL("../componentes/student-assignment-options.tsx", import.meta.url), "utf8"), /aria-multiselectable="true"/);
  assert.match(assignment, /max-h-64 min-w-0 overflow-y-auto/);
});
const table = readFileSync(new URL("../componentes/routine-table-view.tsx", import.meta.url), "utf8");
const bodyMap = readFileSync(new URL("../componentes/body-map.tsx", import.meta.url), "utf8");
const figure = readFileSync(new URL("../componentes/body-map-figure.tsx", import.meta.url), "utf8");
const nativeRequire = createRequire(import.meta.url);

test("el detalle usa Volver con Escape y cede primero a los modales superiores", () => {
  assert.match(table, /if \(modalOpen \|\| mapOpen \|\| event\.defaultPrevented\) return/);
  assert.match(table, /event\.key === "Escape"/);
  assert.match(table, /closeRef\.current\(\)/);
  assert.match(table, /window\.removeEventListener\("keydown", onKeyDown\)/);
  assert.match(page, /modalOpen=\{Boolean\(assignmentTarget/);
  assert.match(bodyMap, /useDialogKeyboard\(modalRef, open, onClose/);
});

test("el teclado desplaza el detalle, bloquea el fondo y respeta los campos editables", () => {
  for (const key of ["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End"]) assert.match(table, new RegExp(key));
  assert.match(table, /container\.scrollBy/);
  assert.match(table, /container\.scrollTo/);
  assert.match(table, /document\.body\.style\.overflow = "hidden"/);
  assert.match(table, /document\.body\.style\.overflow = previousOverflow/);
  assert.match(table, /scrollRef\.current\?\.focus/);
  assert.match(table, /input, textarea, select, \[contenteditable\]/);
  assert.match(table, /overscroll-contain/);
});

function loadBodyMapModule(source: string, isModal = false) {
  const loaded = { exports: {} };
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  runInNewContext(code, {
    module: loaded, exports: loaded.exports,
    require: (name: string) => isModal && name === "./body-map-figure" ? { BodyMapFigure: () => null } : isModal && name.startsWith("@/componentes/keyboard-") ? {} : nativeRequire(name),
    console,
  });
  return loaded.exports as Record<string, unknown>;
}

test("el mapa conserva ambas vistas vectoriales y regiones dinámicas independientes", () => {
  const BodyMapFigure = loadBodyMapModule(figure).BodyMapFigure as React.ComponentType<{ view: "front" | "back"; zoneColor: (zone: string) => string; zoneSeries: (zone: string) => number }>;
  const props = { zoneColor: (zone: string) => zone === "quad" || zone === "glutes" ? "#f6e58d" : "#3a3a3a", zoneSeries: (zone: string) => zone === "quad" || zone === "glutes" ? 4 : 0 };
  const front = renderToStaticMarkup(React.createElement(BodyMapFigure, { ...props, view: "front" }));
  const back = renderToStaticMarkup(React.createElement(BodyMapFigure, { ...props, view: "back" }));
  for (const zone of ["chest", "shoulders", "biceps", "forearms", "core", "quad", "adductors", "calves"]) assert.match(front, new RegExp(`data-zone="${zone}"`));
  for (const zone of ["back", "shoulders", "triceps", "forearms", "glutes", "hamstring", "calves"]) assert.match(back, new RegExp(`data-zone="${zone}"`));
  assert.match(front, /data-zone="quad"[^>]*fill="#f6e58d"/);
  assert.match(back, /data-zone="glutes"[^>]*fill="#f6e58d"/);
  assert.doesNotMatch(front + back, /<circle|<rect/);
  assert.match(bodyMap, /Vista anterior/);
  assert.match(bodyMap, /Vista posterior/);
  assert.match(bodyMap, /Distribución semanal/);
  assert.match(bodyMap, /weekly\.map/);
});

test("se conserva la escala de intensidad y se reconocen alias musculares existentes", () => {
  const bodyMapExports = loadBodyMapModule(bodyMap, true);
  const intensityColor = bodyMapExports.intensityColor as (series: number, max: number) => string;
  const mapMuscleToZone = bodyMapExports.mapMuscleToZone as (muscle: string) => string;
  assert.deepEqual([intensityColor(0, 19), intensityColor(4, 19), intensityColor(10, 19), intensityColor(19, 19)], ["#3a3a3a", "#f6e58d", "#d4af37", "#ff9f1c"]);
  for (const [muscle, zone] of [["Pecho", "chest"], ["Dorsales", "back"], ["Espalda", "back"], ["Hombros", "shoulders"], ["Bíceps", "biceps"], ["Tríceps", "triceps"], ["Core", "core"], ["Cuádriceps", "quad"], ["Aductores", "adductors"], ["Glúteos", "glutes"], ["Isquios", "hamstring"], ["Gemelos", "calves"], ["Antebrazos", "forearms"], ["Lumbar", "back"]]) assert.equal(mapMuscleToZone(muscle), zone);
  assert.match(bodyMap, /upperSeries \/ totalSeries/);
  assert.match(bodyMap, /lowerSeries \/ totalSeries/);
});
const api = readFileSync(new URL("../app/api/rutinas/[id]/route.ts", import.meta.url), "utf8");
const routinesLib = readFileSync(new URL("../lib/rutinas.ts", import.meta.url), "utf8");
const schema = readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
const migration = readFileSync(new URL("../prisma/migrations/20260802120000_add_routine_day_warmup/migration.sql", import.meta.url), "utf8");
const management = readFileSync(new URL("../componentes/routine-management-panel.tsx", import.meta.url), "utf8");
const followUp = readFileSync(new URL("../componentes/routine-follow-up.tsx", import.meta.url), "utf8");
const followUpApi = readFileSync(new URL("../app/api/seguimiento/route.ts", import.meta.url), "utf8");
const routinesApi = readFileSync(new URL("../app/api/rutinas/route.ts", import.meta.url), "utf8");
const keyboardNavigation = readFileSync(new URL("../componentes/use-routine-keyboard-navigation.ts", import.meta.url), "utf8");
const editor = page.slice(page.indexOf("function RoutineEditor"), page.indexOf("function ExerciseEditor"));
const submitFlow = page.slice(page.indexOf("async function submit"), page.indexOf("async function duplicate"));
const editorActions = editor.slice(editor.lastIndexOf('<div className="mt-6 flex flex-wrap justify-end gap-3">'));
const activeActions = editorActions.slice(editorActions.indexOf("{updatingActiveRoutine ?"), editorActions.indexOf(": <>"));
const draftActions = editorActions.slice(editorActions.indexOf(": <>"));

test("Rutinas usa un listado compacto de gestión y conserva el editor separado", () => {
  assert.match(page, /<RoutineManagementPanel/);
  assert.doesNotMatch(page, /function RoutineCard/);
  for (const heading of ["Rutina", "Alumno", "Objetivo", "Estado", "Volumen", "Última sesión", "Progreso", "Acciones"]) assert.match(management, new RegExp(heading));
  assert.match(management, /min-h-\[78px\]/);
});

test("las acciones visibles son Abrir plan, seguimiento y menú contextual", () => {
  assert.match(management, /Abrir plan/);
  assert.match(management, /aria-label="Abrir seguimiento"/);
  assert.match(management, /aria-label="Más acciones"/);
  for (const action of ["Editar", "Duplicar", "Usar como plantilla", "Asignar alumnos", "Archivar", "Eliminar rutina"]) assert.match(management, new RegExp(action));
  assert.doesNotMatch(management, /Ver contenido/);
});

test("Ver contenido separa series de fuerza, bloques, circuitos y distribución semanal", () => {
  assert.match(table, /routineSeriesMetrics\(routine\)/);
  for (const content of ["Series de fuerza", "Bloques", "Circuitos", "Min. programados", "Distribución semanal", "Ver desglose por día"]) assert.match(table, new RegExp(content.replace(".", "\\.")));
  assert.match(table, /weeklyDistribution\.map/);
  assert.match(table, /perDay\.map/);
  assert.match(table, /item\.percentage/);
});

test("Ver contenido muestra los días antes que las métricas", () => {
  assert.ok(table.indexOf("{routine.days.map") < table.indexOf('aria-label="Métricas y distribución de la rutina"'));
});

test("la distribución semanal aparece después de todo el contenido de la rutina", () => {
  const metricsSection = table.indexOf('aria-label="Métricas y distribución de la rutina"');
  assert.ok(metricsSection > table.indexOf("{routine.days.map"));
  assert.ok(table.indexOf("Distribución semanal", metricsSection) > metricsSection);
});

test("el orden móvil conserva acordeones compactos antes del resumen", () => {
  assert.match(table, /openDayId/);
  assert.match(table, /aria-expanded=\{open\}/);
  assert.match(table, /md:hidden/);
  assert.ok(table.indexOf("aria-expanded={open}") < table.indexOf('aria-label="Métricas y distribución de la rutina"'));
});

test("una rutina activa muestra Actualizar rutina", () => {
  assert.match(activeActions, /Actualizar rutina/);
  assert.match(activeActions, /Actualizando…/);
});

test("una rutina activa no muestra Activar rutina", () => {
  assert.doesNotMatch(activeActions, />Activar rutina</);
});

test("una rutina activa no muestra Guardar como Activa", () => {
  assert.doesNotMatch(activeActions, /Guardar como/);
  assert.doesNotMatch(editorActions, /Guardar como \$\{label\(form\.status\)\}/);
});

test("la actualización fuerza el estado ACTIVA en cliente y servidor", () => {
  assert.match(submitFlow, /updatingActiveRoutine \? "activa"/);
  assert.match(api, /existing\.status === "ACTIVA"[\s\S]*status: "activa" as const/);
  assert.match(api, /routineData\(updateInput\)/);
});

test("actualizar usa PUT sobre el mismo registro y no crea otra rutina", () => {
  assert.match(submitFlow, /editing \? `\/api\/rutinas\/\$\{editing\.id\}`/);
  assert.match(submitFlow, /method: editing \? "PUT" : "POST"/);
  assert.match(api, /trainingRoutine\.update\(\{ where: \{ id \}/);
  assert.doesNotMatch(api, /transaction\.trainingRoutine\.create\(/);
});

test("actualizar no duplica asignaciones existentes", () => {
  assert.match(api, /existingStudentIds = new Set\(existing\.assignments/);
  assert.match(api, /newStudentIds = updateInput\.studentIds\.filter/);
  assert.match(api, /if \(newStudentIds\.length\) await transaction\.trainingRoutineAssignment\.createMany/);
});

test("actualizar conserva y sincroniza los alumnos seleccionados", () => {
  assert.match(api, /selectedStudentIds = new Set\(updateInput\.kind === "assigned" \? updateInput\.studentIds/);
  assert.match(api, /routineId_studentId: \{ routineId: id, studentId: assignment\.studentId \}/);
});

test("días y ejercicios retirados con historial se archivan", () => {
  assert.match(api, /const hasHistory = removed\.workoutLogs\.length > 0/);
  assert.match(api, /data: \{ active: false, archivedAt: new Date\(\) \}/);
  assert.match(api, /removedDay\.workoutSessions\.length > 0/);
});

test("cada actualización conserva una versión histórica", () => {
  assert.match(api, /trainingRoutineVersion\.create/);
  assert.match(api, /routineVersionSnapshot\(updateInput\)/);
  assert.match(api, /changeSummary\(currentInput, updateInput\)/);
});

test("la actualización no modifica ni elimina sesiones finalizadas", () => {
  assert.doesNotMatch(api, /transaction\.workoutSession\.(?:update|delete|deleteMany)/);
});

test("una rutina nueva o borrador muestra Guardar borrador", () => {
  assert.match(draftActions, /Guardar borrador/);
});

test("una rutina nueva o borrador muestra Activar rutina", () => {
  assert.match(draftActions, /Activar rutina/);
});

test("el guardado bloquea doble toque", () => {
  assert.match(submitFlow, /if \(saving \|\| saveInFlight.current\) return/);
  assert.match(editorActions, /disabled=\{saving\}/);
});

test("una actualización activa informa el mensaje correcto", () => {
  assert.match(submitFlow, /Rutina actualizada correctamente/);
  assert.match(submitFlow, /updatingActiveRoutine \? "Rutina actualizada correctamente"/);
});

test("un error conserva el formulario abierto y sus datos", () => {
  const errorBranch = submitFlow.slice(submitFlow.indexOf("catch (saveError)"));
  assert.match(errorBranch, /setError/);
  assert.doesNotMatch(errorBranch, /setForm\(|setOpen\(false\)|setEditing\(null\)/);
});

test("las rutinas archivadas continúan sin acceso de edición", () => {
  assert.match(management, /disabled=\{routine\.status === "archivada"\}/);
});

test("la eliminación directa usa modal propio, protege doble toque y preserva historial", () => {
  assert.match(management, /role="dialog"/);
  assert.match(management, /Las sesiones realizadas, cargas, marcas, puntos y datos del alumno se conservarán/);
  assert.doesNotMatch(page.slice(page.indexOf("async function remove"), page.indexOf("async function archive")), /window\.confirm/);
  assert.match(api, /requireAdminApiResponse/);
  assert.doesNotMatch(api, /ARCHIVE_FIRST/);
  assert.match(schema, /routine\s+TrainingRoutine\?\s+@relation\(fields: \[routineId\], references: \[id\], onDelete: SetNull\)/);
  assert.match(schema, /exercise\s+TrainingRoutineExercise\?\s+@relation\(fields: \[exerciseId\], references: \[id\], onDelete: SetNull\)/);
  assert.doesNotMatch(api, /workoutSession\.(?:delete|deleteMany)/);
});

test("el panel lateral muestra datos reales, tendencia y molestias sin inventar porcentaje", () => {
  for (const content of ["Sesiones completadas", "Última sesión", "Duración promedio", "Progreso general", "Progreso reciente", "Molestia reportada", "Abrir seguimiento completo"]) assert.match(management, new RegExp(content));
  assert.match(management, /progressPercentage/);
  assert.match(management, /Sin métrica válida/);
});

test("Seguimiento usa una bandeja compacta y prioriza molestias o ausencia de registros", () => {
  assert.match(followUp, /Necesitan atención/);
  assert.match(followUp, /student\.latestPainReport \|\| student\.sessionCount === 0/);
  assert.match(followUp, /grid-cols-\[1\.2fr_1\.2fr_100px_80px_90px_90px_110px\]/);
  assert.doesNotMatch(followUp, /grid items-stretch gap-4/);
});

test("la navegación principal de Rutinas queda en tres pestañas sin perder las acciones de asignación", () => {
  const navigation = page.slice(page.indexOf('<nav className="mb-4'), page.indexOf('{activeTab === "seguimiento"'));
  for (const tab of ["Rutinas", "Biblioteca", "Seguimiento"]) assert.match(navigation, new RegExp(`"${tab}"`));
  assert.doesNotMatch(navigation, /Asignaciones/);
  for (const action of ["Usar plantilla", "Asignar alumnos"]) assert.match(management, new RegExp(action));
});

test("Biblioteca reutiliza Plantillas y muestra sólo búsqueda y objetivo", () => {
  assert.match(page, /activeTab === "plantillas"\) return routine\.kind === "template" && matchesQuery && \(objectiveFilter/);
  assert.doesNotMatch(page, /<select aria-label="Estado"/);
  assert.match(page, /librarySection === "classes"/);
  assert.match(page, /<select aria-label="Alumno"/);
  assert.match(page, /mode="plantillas"/);
});

function routineListItem(id: string, kind: TrainingRoutine["kind"], status: TrainingRoutine["status"], updatedAt: string) {
  return { id, kind, status, updatedAt } as TrainingRoutine;
}

test("Rutinas expone navegación visible para Activas, Borradores y Archivadas con contadores reales", () => {
  const overview = readFileSync(new URL("../componentes/routine-management-overview.tsx", import.meta.url), "utf8");
  assert.match(page, /RoutineManagementIndicators counts=\{statusCounts\}/);
  assert.match(overview, /aria-label="Indicadores de rutinas"/);
  for (const title of ["Rutinas activas", "Clientes sin rutina", "Borradores", "Archivadas"]) assert.ok(overview.includes(title));
  assert.match(overview, /aria-pressed=\{selected === key\}/);
  assert.doesNotMatch(page, /Todos los estados/);

  const routines = [
    routineListItem("active", "assigned", "activa", "2026-08-10T10:00:00.000Z"),
    routineListItem("draft", "assigned", "borrador", "2026-08-11T10:00:00.000Z"),
    routineListItem("archived", "assigned", "archivada", "2026-08-12T10:00:00.000Z"),
    routineListItem("template", "template", "borrador", "2026-08-13T10:00:00.000Z"),
  ];
  assert.deepEqual(routineStatusCounts(routines), { activas: 1, borradores: 1, archivadas: 1 });
  assert.deepEqual(routinesForStatusSection(routines, "activas").map((routine) => routine.id), ["active"]);
  assert.deepEqual(routinesForStatusSection(routines, "borradores").map((routine) => routine.id), ["draft"]);
  assert.deepEqual(routinesForStatusSection(routines, "archivadas").map((routine) => routine.id), ["archived"]);
});

test("los borradores asignados se ordenan por última modificación sin mezclarse con plantillas", () => {
  const routines = [
    routineListItem("older", "assigned", "borrador", "2026-08-10T10:00:00.000Z"),
    routineListItem("template", "template", "borrador", "2026-08-14T10:00:00.000Z"),
    routineListItem("newer", "assigned", "borrador", "2026-08-13T10:00:00.000Z"),
  ];
  assert.deepEqual(routinesForStatusSection(routines, "borradores").map((routine) => routine.id), ["newer", "older"]);
});

test("cada estado conserva sus acciones y mensajes contextuales", () => {
  assert.match(management, /Continuar editando/);
  assert.match(management, /isDraft \? \(\) => actions\.edit\(routine\)/);
  for (const message of ["No hay rutinas activas.", "No tenés borradores pendientes.", "No hay rutinas archivadas."]) assert.match(management, new RegExp(message));
  assert.match(management, /label="Restaurar"/);
  assert.match(management, /Duplicar/);
});

test("el editor elimina la navegación visual adicional y conserva las tarjetas de días", () => {
  assert.doesNotMatch(editor, /Día anterior|Día siguiente|Día \{currentDayIndex \+ 1\} de/);
  assert.match(editor, /aria-label="Días de la rutina"/);
  assert.match(editor, /setActiveDay\(day\.dayNumber\)/);
});

test("ArrowRight y ArrowLeft recorren controles en orden DOM sin alterar el formulario", () => {
  assert.equal(routineArrowDirection("ArrowRight", { tagName: "INPUT", selectionStart: 4, selectionEnd: 4, valueLength: 4 }), 1);
  assert.equal(routineArrowDirection("ArrowLeft", { tagName: "INPUT", selectionStart: 0, selectionEnd: 0, valueLength: 4 }), -1);
  assert.match(page, /onKeyDownCapture=\{handleKeyboardNavigation\}/);
  assert.match(keyboardNavigation, /querySelectorAll<HTMLElement>\(navigableControlSelector\)/);
  assert.match(keyboardNavigation, /controls\[currentIndex \+ direction\]/);
  assert.doesNotMatch(keyboardNavigation, /setForm|clientId|submit|requestSubmit|click\(/);
});

test("las flechas horizontales respetan el cursor y la selección en texto", () => {
  assert.equal(routineArrowDirection("ArrowRight", { tagName: "INPUT", selectionStart: 2, selectionEnd: 2, valueLength: 4 }), null);
  assert.equal(routineArrowDirection("ArrowLeft", { tagName: "INPUT", selectionStart: 2, selectionEnd: 2, valueLength: 4 }), null);
  assert.equal(routineArrowDirection("ArrowRight", { tagName: "INPUT", selectionStart: 1, selectionEnd: 3, valueLength: 4 }), null);
});

test("textarea sólo navega desde sus límites", () => {
  assert.equal(routineArrowDirection("ArrowDown", { tagName: "TEXTAREA", selectionStart: 3, selectionEnd: 3, valueLength: 6 }), null);
  assert.equal(routineArrowDirection("ArrowDown", { tagName: "TEXTAREA", selectionStart: 6, selectionEnd: 6, valueLength: 6 }), 1);
  assert.equal(routineArrowDirection("ArrowUp", { tagName: "TEXTAREA", selectionStart: 0, selectionEnd: 0, valueLength: 6 }), -1);
});

test("selects, fechas y flechas verticales numéricas conservan su comportamiento nativo", () => {
  assert.equal(routineArrowDirection("ArrowDown", { tagName: "SELECT" }), null);
  assert.equal(routineArrowDirection("ArrowRight", { tagName: "SELECT" }), 1);
  assert.equal(routineArrowDirection("ArrowRight", { tagName: "INPUT", inputType: "date" }), null);
  assert.equal(routineArrowDirection("ArrowUp", { tagName: "INPUT", inputType: "number" }), null);
  assert.equal(routineArrowDirection("ArrowRight", { tagName: "INPUT", inputType: "number" }), 1);
  assert.equal(routineArrowDirection("ArrowDown", { tagName: "INPUT", hasList: true, selectionStart: 2, selectionEnd: 2, valueLength: 2 }), null);
});

test("Tab, Shift Tab y Enter nunca son capturados por la navegación", () => {
  for (const key of ["Tab", " "]) assert.equal(routineArrowDirection(key, { tagName: "INPUT", selectionStart: 0, selectionEnd: 0, valueLength: 0 }), null);
  assert.match(keyboardNavigation, /event\.shiftKey/);
  assert.match(keyboardNavigation, /if \(direction === null\) return/);
});

test("Enter avanza entre campos de rutina sin incluir controles de acción", () => {
  assert.equal(shouldEnterAdvance({ tagName: "INPUT", inputType: "number" }), true);
  assert.equal(shouldEnterAdvance({ tagName: "SELECT" }), true);
  assert.equal(shouldEnterAdvance({ tagName: "TEXTAREA" }), false);
  assert.equal(shouldEnterAdvance({ tagName: "BUTTON" }), false);
  assert.equal(shouldEnterAdvance({ tagName: "INPUT", inputType: "checkbox" }), false);
  assert.match(keyboardNavigation, /event\.key === "Enter"/);
  assert.doesNotMatch(keyboardNavigation, /requestSubmit|\.click\(/);
});

test("el orden DOM continúa entre ejercicios y bloques sin incluir botones de acción", () => {
  assert.equal(keyboardNavigation.includes("button"), false);
  assert.match(keyboardNavigation, /input:not\(\[type="hidden"\]\):not\(\[disabled\]\), select:not\(\[disabled\]\), textarea:not\(\[disabled\]\)/);
  assert.ok(editor.indexOf("currentDay.blocks") < editor.indexOf("<BlockEditor"));
  assert.match(page, /block\.exercises\.map/);
});

test("el foco evita saltos y sólo desplaza controles fuera del viewport", () => {
  assert.equal(routineControlNeedsScroll({ top: 20, left: 20, right: 300, bottom: 100 }, { width: 390, height: 844 }), false);
  assert.equal(routineControlNeedsScroll({ top: 20, left: 20, right: 300, bottom: 850 }, { width: 390, height: 844 }), true);
  assert.match(keyboardNavigation, /focus\(\{ preventScroll: true \}\)/);
  assert.match(keyboardNavigation, /scrollIntoView\(\{ behavior: "smooth", block: "nearest", inline: "nearest" \}\)/);
});

test("Seguimiento reemplaza rutina por lugar estructurado y molestia activa", () => {
  assert.doesNotMatch(followUp, /Todas las rutinas/);
  for (const option of ["Todos los lugares", "Gimnasio", "Salón", "Casa", "Con molestia activa"]) assert.match(followUp, new RegExp(option));
  assert.match(followUp, /student\.activeRoutine\?\.location/);
  assert.match(followUpApi, /location: assignment\.routine\.location/);
});

test("el lugar se clasifica sólo desde valores estructurados reconocidos", () => {
  assert.equal(routineTrainingLocation("Gimnasio completo"), "gym");
  assert.equal(routineTrainingLocation("Salón BM Training"), "studio");
  assert.equal(routineTrainingLocation("Casa"), "home");
  assert.equal(routineTrainingLocation("Rutina de gimnasio en casa"), null);
});

test("una molestia es activa hasta siete días y deja de alertar desde el octavo", () => {
  const today = new Date("2026-08-12T12:00:00Z");
  assert.equal(isActivePainReport("2026-08-12", today), true);
  assert.equal(isActivePainReport("2026-08-06", today), true);
  assert.equal(isActivePainReport("2026-08-05", today), true);
  assert.equal(isActivePainReport("2026-08-04", today), false);
  assert.equal(isActivePainReport("2026-08-05", new Date("2026-08-13T02:30:00Z")), true);
  assert.match(followUpApi, /isActivePainReport\(latestPain\.date\)/);
  assert.match(routinesApi, /isActivePainReport\(pain\.date, now\)/);
});

test("la vista de escritorio conserva la tabla completa", () => {
  assert.match(table, /hidden overflow-x-auto md:block/);
  for (const heading of ["Ejercicio", "Series", "Reps", "Carga", "Descanso", "Observaciones", "Video"]) assert.match(table, new RegExp(heading));
});

test("el selector móvil conserva ancho, desplazamiento y conteo legible", () => {
  assert.match(editor, /aria-label="Días de la rutina"/);
  assert.match(editor, /snap-x snap-mandatory/);
  assert.match(editor, /overflow-x-auto/);
  assert.match(editor, /w-36 shrink-0 snap-start/);
  assert.match(editor, /whitespace-nowrap font-bold">Día/);
  assert.match(editor, /day\.exercises\.length/);
  assert.match(editor, />\+ Día</);
});

test("las acciones del día quedan compactas y ordenadas sin cambiar handlers", () => {
  assert.match(editor, /grid grid-cols-2 gap-2/);
  assert.match(editor, /Mover izquierda/);
  assert.match(editor, /Mover derecha/);
  assert.match(editor, /onClick=\{duplicateDay\}/);
  assert.match(editor, /onClick=\{addExercise\}/);
  assert.match(editor, /onClick=\{removeDay\}/);
  assert.match(editor, /col-span-2 min-h-10/);
});

test("el entrenador edita una entrada en calor independiente por cada día", () => {
  assert.match(editor, />Entrada en calor<textarea/);
  assert.match(editor, /value=\{currentDay\.warmup\}/);
  assert.match(editor, /warmup: event\.target\.value/);
  assert.match(editor, /Ej\.: movilidad, activación y ejercicios preparatorios\.\.\./);
  assert.ok(editor.indexOf("Objetivo del día") < editor.indexOf("Entrada en calor"));
  assert.ok(editor.indexOf("Entrada en calor") < editor.indexOf(">Observaciones<textarea"));
  assert.match(page, /warmup: day\.warmup/);
  assert.match(page, /warmup: source\.warmup/);
});

test("la entrada en calor se persiste con compatibilidad para rutinas antiguas", () => {
  assert.match(schema, /warmup\s+String\s+@default\(""\)/);
  assert.match(migration, /ADD COLUMN "warmup" TEXT NOT NULL DEFAULT ''/);
  assert.match(routinesLib, /warmup: day\.warmup\?\.trim\(\) \?\? ""/);
  assert.match(routinesLib, /warmup: day\.warmup/);
  assert.match(api, /warmup: dayInput\.warmup\?\.trim\(\) \?\? ""/);
  assert.match(api, /warmup: day\.warmup \?\? ""/);
});

test("Ver contenido muestra la entrada en calor antes de los ejercicios y conserva líneas", () => {
  assert.match(table, /day\.warmup\.trim\(\)/);
  assert.match(table, /Entrada en calor/);
  assert.match(table, /whitespace-pre-wrap/);
  assert.ok(table.indexOf("day.warmup.trim()") < table.indexOf("conditioningBlocks.map"));
});

test("actualizar una rutina activa incluye warmup sin duplicar rutina ni tocar sesiones", () => {
  assert.match(submitFlow, /warmup: day\.warmup/);
  assert.match(api, /trainingRoutineDay\.update/);
  assert.match(api, /routineVersionSnapshot\(updateInput\)/);
  assert.doesNotMatch(api, /transaction\.workoutSession\.(?:update|delete|deleteMany)/);
  assert.doesNotMatch(api, /transaction\.trainingRoutine\.create\(/);
});
