"use client";
import { SearchWithFilters } from "@/componentes/search-with-filters";
import { LibraryDragCard, useLibraryCopyBusy } from "@/componentes/routine-library-drag";
import { useResultNavigation } from "@/componentes/use-result-navigation";
import { useDialogKeyboard } from "@/componentes/keyboard-dialog";
import { routineDrawerKeyboard } from "@/lib/routine-drawer-keyboard";

import { useEffect, useMemo, useRef, useState } from "react";
import pickerStyles from "./routine-library-picker.module.css";
import { BmRoutineIcon, BmEyeIcon } from "@/componentes/icons";
import { inputClass } from "@/componentes/module-shell";
import { TrainingLibraryFavoriteButton } from "@/componentes/training-library-favorite-button";
import { filterTrainingLibraryBlocks, trainingLibraryLastUsedLabel } from "@/lib/training-library";
import { TRAINING_BLOCK_LABELS } from "@/lib/training-blocks";
import type { TrainingLibraryBlock, TrainingLibraryFolder, TrainingLibraryView } from "@/types/training-library";

function blockSummary(block: TrainingLibraryBlock) {
  const exercises = `${block.content.exercises.length} ejercicio${block.content.exercises.length === 1 ? "" : "s"}`;
  if (block.content.durationSeconds) return `${exercises} · ${Math.round(block.content.durationSeconds / 60)} min`;
  if (block.content.rounds) return `${exercises} · ${block.content.rounds} rondas`;
  return exercises;
}

function exerciseTarget(block: TrainingLibraryBlock, exercise: TrainingLibraryBlock["content"]["exercises"][number]) {
  if (exercise.targetType === "TIME" && exercise.targetSeconds) return `${exercise.targetSeconds} s${exercise.targetSide ? `/${exercise.targetSide}` : ""}`;
  if (exercise.targetType === "REPS" && exercise.targetRepetitions) return `${exercise.targetRepetitions}${exercise.targetSide ? `/${exercise.targetSide}` : ""}`;
  if (exercise.targetType === "DISTANCE" && exercise.targetDistance) return exercise.targetDistance;
  if (exercise.targetType === "REST" && exercise.targetSeconds) return `${exercise.targetSeconds} s de pausa`;
  if (block.type === "STRENGTH") return `${exercise.sets} × ${exercise.repetitions}`;
  return "Objetivo libre";
}

function blockConfiguration(block: TrainingLibraryBlock) {
  const values: string[] = [];
  if (block.content.rounds) values.push(`${block.content.rounds} rondas`);
  if (block.content.durationSeconds) values.push(`${Math.round(block.content.durationSeconds / 60)} min`);
  if (block.content.workSeconds) values.push(`${block.content.workSeconds} s trabajo`);
  if (block.content.restSeconds !== null) values.push(`${block.content.restSeconds} s pausa`);
  if (block.content.restBetweenRoundsSeconds) values.push(`${block.content.restBetweenRoundsSeconds} s entre rondas`);
  if (block.content.targetRounds) values.push(`${block.content.targetRounds} estaciones`);
  return values;
}

async function responseError(response: Response) {
  try { return ((await response.json()) as { error?: string }).error ?? "No se pudo actualizar el favorito."; }
  catch { return "No se pudo actualizar el favorito."; }
}

export function TrainingLibraryBlockPicker({ blocks, folders, ready, error, busyId, close, add, onBlockChanged, integrated = false }: {
  integrated?: boolean;
  blocks: TrainingLibraryBlock[];
  folders: TrainingLibraryFolder[];
  ready: boolean;
  error: string;
  busyId: string;
  close: () => void;
  add: (block: TrainingLibraryBlock) => void;
  onBlockChanged: (block: TrainingLibraryBlock) => void;
}) {
  const copyBusy = useLibraryCopyBusy();
  const [view, setView] = useState<TrainingLibraryView>("all");
  const [query, setQuery] = useState("");
  const [folderId, setFolderId] = useState("all");
  const [type, setType] = useState("all");
  const [tag, setTag] = useState("all");
  const [favoriteBusy, setFavoriteBusy] = useState("");
  const [favoriteError, setFavoriteError] = useState("");
  const [expandedId, setExpandedId] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const tags = useMemo(() => [...new Set(blocks.filter((block) => block.status === "active").flatMap((block) => block.tags))].sort((left, right) => left.localeCompare(right, "es")), [blocks]);
  const visible = useMemo(() => filterTrainingLibraryBlocks(blocks, { query, folderId, type, tag, status: "active", view }), [blocks, folderId, query, tag, type, view]);

  useEffect(() => { const previous = document.activeElement as HTMLElement | null; if(window.matchMedia("(min-width: 768px)").matches) searchRef.current?.focus(); return () => previous?.focus(); }, []);

  async function toggleFavorite(block: TrainingLibraryBlock) {
    if (favoriteBusy || busyId || block.status !== "active") return;
    setFavoriteBusy(block.id); setFavoriteError("");
    try {
      const response = await fetch(`/api/training-library/blocks/${block.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isFavorite: !block.isFavorite }) });
      if (!response.ok) return setFavoriteError(await responseError(response));
      onBlockChanged(await response.json() as TrainingLibraryBlock);
    } catch { setFavoriteError("No se pudo actualizar el favorito."); }
    finally { setFavoriteBusy(""); }
  }

  const pickerRef = useRef<HTMLElement>(null);
  const resultsKeyboard = useResultNavigation(pickerRef, searchRef);
  const closeLevel = () => { if (expandedId) setExpandedId(""); else close(); };
  const dialogKeyboard = useDialogKeyboard(pickerRef, true, closeLevel, { priority: 90, autoFocus: false, dismissible: !busyId && !favoriteBusy });
  const emptyMessage = view === "favorites" ? "No tenés bloques favoritos." : view === "recent" ? "Todavía no usaste bloques de la Biblioteca." : "No hay bloques activos que coincidan.";

  return <div onKeyDown={event=>{resultsKeyboard(event);if(!integrated)dialogKeyboard(event);else routineDrawerKeyboard(event);}} className={pickerStyles.picker+' '+(integrated?'routine-library-drawer':'fixed inset-0 z-[70] bg-black/80 p-2 sm:p-6')}>
    <section ref={pickerRef} tabIndex={-1} role="dialog" aria-modal={!integrated} aria-labelledby="block-library-picker-title" className="library-surface">
      <header className="library-header"><span className="library-icon"><BmRoutineIcon size={22}/></span><div><h2 id="block-library-picker-title">Agregar bloques</h2><p>Copias independientes para este día.</p></div><button type="button" disabled={Boolean(busyId||favoriteBusy)} onClick={closeLevel} aria-label={expandedId ? "Cerrar vista previa del bloque" : "Cerrar selector de Biblioteca"}>×</button></header>
      <div className="library-tools"><SearchWithFilters search={<input ref={searchRef} data-keyboard-results-search data-keyboard-owned="true" type="search" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} placeholder="Buscar bloque…" aria-label="Buscar bloque" className={inputClass} />} activeCount={[folderId,type,tag].filter(value=>value !== "all").length}><div className="filter-fields"><select aria-label="Carpeta" value={folderId} onChange={(event) => setFolderId(event.target.value)} className={inputClass}><option value="all">Todas las carpetas</option><option value="unfiled">Sin carpeta</option>{folders.filter((folder) => folder.status === "active").map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select><select aria-label="Tipo de bloque" value={type} onChange={(event) => setType(event.target.value)} className={inputClass}><option value="all">Todos los tipos</option>{Object.entries(TRAINING_BLOCK_LABELS).map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select><select aria-label="Tag" value={tag} onChange={(event) => setTag(event.target.value)} className={inputClass}><option value="all">Todos los tags</option>{tags.map((value) => <option key={value} value={value}>{value}</option>)}</select><button type="button" className="trainer-filter-clear" onClick={()=>{setFolderId("all");setType("all");setTag("all");}}>Limpiar filtros</button></div></SearchWithFilters>
      <nav className="library-tabs" aria-label="Vista rápida de Biblioteca">{([['all','Todos'],['favorites','Favoritos'],['recent','Recientes']] as const).map(([value,title])=><button key={value} type="button" aria-current={view===value?'page':undefined} onClick={()=>{setView(value);setExpandedId('');}}>{title}</button>)}</nav></div>
      <div className="library-results">
        {favoriteError&&<p role="alert">{favoriteError}</p>}
        {error?<p role="alert">{error}</p>:!ready?<p className="library-empty">Cargando bloques…</p>:!visible.length?<p className="library-empty">{emptyMessage}</p>:<>
        <p className="library-count">{visible.length} bloques disponibles</p>
        {visible.map(block=>{const expanded=expandedId===block.id,previewId='block-preview-'+block.id;return <LibraryDragCard key={block.id} disabled={Boolean(busyId||favoriteBusy)} source={integrated?{kind:'block',title:block.name,resolve:async()=>({kind:'block',block}),done:()=>{if(block.id.startsWith('suggested:'))return;void fetch('/api/training-library/blocks/'+block.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'markUsed'})}).then(async response=>{if(response.ok)onBlockChanged(await response.json() as TrainingLibraryBlock);}).catch(()=>undefined);}}:undefined}>
          <span className="library-icon"><BmRoutineIcon size={23}/></span><div className="library-card-text"><strong>{block.name}</strong><small>{TRAINING_BLOCK_LABELS[block.type]} · {blockSummary(block)}</small>{(block.folder?.name||block.tags.length>0)&&<small>{[block.folder?.name,...block.tags.slice(0,3)].filter(Boolean).join(' · ')}</small>}{view==='recent'&&<small>{trainingLibraryLastUsedLabel(block.lastUsedAt)}</small>}</div>
          <div className="library-card-actions">{!block.id.startsWith('suggested:')&&<TrainingLibraryFavoriteButton block={block} busy={favoriteBusy===block.id} toggle={item=>void toggleFavorite(item)}/>}
          <button type="button" aria-label={(expanded?'Ocultar':'Ver')+' contenido de '+block.name} aria-expanded={expanded} aria-controls={previewId} onClick={()=>setExpandedId(expanded?'':block.id)}><BmEyeIcon size={17}/></button>
          <button type="button" data-keyboard-result disabled={Boolean(busyId||favoriteBusy)||copyBusy} onClick={event=>{if(event.detail<2)add(block);}}>{busyId===block.id?'Agregando…':'Agregar'}</button></div>
          {expanded&&<div id={previewId} className="library-block-preview"><p>{blockConfiguration(block).join(' · ')}</p>{block.content.instructions&&<p>{block.content.instructions}</p>}<ol>{block.content.exercises.map(exercise=><li key={exercise.order} className="flex flex-wrap justify-between gap-2 border-b border-[var(--border-soft)] py-2"><strong>{exercise.order}. {exercise.name}</strong><span>{exerciseTarget(block,exercise)}{exercise.restSeconds?' · '+exercise.restSeconds+' s':''}</span></li>)}</ol></div>}
        </LibraryDragCard>;})}</>}
      </div>
    </section>
  </div>;
}
