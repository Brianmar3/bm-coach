"use client";
import { SearchWithFilters } from "@/componentes/search-with-filters";
import { LibraryDragCard, useLibraryCopyBusy } from "@/componentes/routine-library-drag";
import { useResultNavigation } from "@/componentes/use-result-navigation";
import { useDialogKeyboard } from "@/componentes/keyboard-dialog";
import { routineDrawerKeyboard } from "@/lib/routine-drawer-keyboard";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { BmRoutineIcon, BmEyeIcon, BmPlusIcon, BmCheckIcon } from "@/componentes/icons";
import pickerStyles from "./routine-library-picker.module.css";
import { EXERCISE_LIBRARY_PAGE_SIZE, filterExerciseLibrary, getExerciseMediaUrl, normalizeLibraryText, paginateExerciseLibrary } from "@/lib/exercise-library";
import type { BMExercise, BMExerciseSummary, ExerciseLibraryFacet } from "@/types/exercise-library";


const ExerciseSessionContext = createContext<{ recent: string[]; favorites: string[]; used: (id: string) => void; favorite: (id: string) => void }>({ recent: [], favorites: [], used: () => {}, favorite: () => {} });
export function RoutineExerciseLibrarySession({ children }: { children: React.ReactNode }) {
  const [recent, setRecent] = useState<string[]>([]), [favorites, setFavorites] = useState<string[]>([]);
  return <ExerciseSessionContext.Provider value={{ recent, favorites, used: id => setRecent(current => [id, ...current.filter(value => value !== id)].slice(0, 30)), favorite: id => setFavorites(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]) }}>{children}</ExerciseSessionContext.Provider>;
}

type CatalogResponse = { total: number; items: BMExerciseSummary[]; facets: { bodyParts: ExerciseLibraryFacet[]; equipment: ExerciseLibraryFacet[]; targets: ExerciseLibraryFacet[] }; mediaEnabled: boolean };

export function ExerciseThumbnail({ exercise, mediaEnabled }: { exercise: BMExerciseSummary; mediaEnabled: boolean }) {
  const src = getExerciseMediaUrl(exercise, "thumbnail", mediaEnabled);
  if (!src) return null;
  return <span className="grid aspect-square w-full place-items-center overflow-hidden rounded-xl bg-zinc-950"><Image src={src} alt="" loading="lazy" unoptimized width={180} height={180} className="h-full w-full object-cover" /></span>;
}

export function ExerciseMedia({ exercise, mediaEnabled }: { exercise: BMExercise; mediaEnabled: boolean }) {
  const src = getExerciseMediaUrl(exercise, "gif", mediaEnabled);
  if (!src) return null;
  return <div className="mx-auto grid size-[180px] place-items-center overflow-hidden rounded-2xl border border-zinc-800 bg-black"><Image src={src} alt={`Demostración de ${exercise.displayNameEs}`} loading="lazy" unoptimized width={180} height={180} className="size-[180px] object-contain" /></div>;
}

export function ExerciseDetail({ exercise, mediaEnabled, onSelect }: { exercise: BMExercise; mediaEnabled: boolean; onSelect?: (exercise: BMExercise) => void }) {
  const steps = exercise.instructionStepsEs.length ? exercise.instructionStepsEs : [exercise.instructionsEs];
  return <div className="space-y-4"><ExerciseMedia exercise={exercise} mediaEnabled={mediaEnabled} /><div><h2 className="text-xl font-black">{exercise.displayNameEs}</h2><p className="mt-1 text-sm text-zinc-400">Músculo: {exercise.targetMuscleLabelEs} · Equipamiento: {exercise.equipmentLabelEs}</p><p className="mt-1 text-xs text-zinc-500">Parte corporal: {exercise.bodyPartLabelEs}</p>{exercise.secondaryMusclesEs.length > 0 && <p className="mt-1 text-xs text-zinc-500">Secundarios: {exercise.secondaryMusclesEs.join(", ")}</p>}</div><div><h3 className="text-xs font-black uppercase tracking-wider text-yellow-400">Instrucciones del ejercicio</h3><ol className="mt-2 space-y-2 text-sm leading-5 text-zinc-300">{steps.map((step, index) => <li key={`${index}-${step}`} className="flex gap-2"><span className="text-yellow-400">{index + 1}.</span><span>{step}</span></li>)}</ol></div>{mediaEnabled && exercise.attribution && <p className="text-[10px] text-zinc-500">{exercise.attribution}</p>}{onSelect && <button type="button" onClick={() => onSelect(exercise)} className="min-h-11 w-full rounded-xl border border-yellow-400/35 bg-yellow-400/[.06] text-sm font-black text-yellow-300">Seleccionar ejercicio</button>}</div>;
}

export function ExerciseLibraryPicker({ open, onClose, onSelect, onMediaAvailabilityChange, onSelectMany, integrated = false }: { onSelectMany?: (exercises: BMExercise[]) => void; integrated?: boolean; open: boolean; onClose: () => void; onSelect: (exercise: BMExercise) => void; onMediaAvailabilityChange?: (available: boolean) => void }) {
  const copyBusy = useLibraryCopyBusy();
  const session = useContext(ExerciseSessionContext);
  const searchRef = useRef<HTMLInputElement>(null);
  const detailBackRef = useRef<HTMLButtonElement>(null);
  const hadDetail = useRef(false);
  const [selection, setSelection] = useState<BMExerciseSummary[]>([]);
  const [catalogError, setCatalogError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [, setAddedId] = useState("");
  const [view, setView] = useState("all");
  const [busy, setBusy] = useState("");
  const [failure, setFailure] = useState("");
  const [added, setAdded] = useState("");
  useEffect(() => { if (!added) return; const timer = setTimeout(() => { setAdded(""); setAddedId(""); }, 2600); return () => clearTimeout(timer); }, [added]);
  const lastAdd = useRef(0);
  const requestRef = useRef<AbortController | null>(null);
  useEffect(() => { if (open) { const previous = document.activeElement as HTMLElement | null; if (window.matchMedia("(min-width: 768px)").matches) searchRef.current?.focus(); return () => { requestRef.current?.abort(); previous?.focus(); }; } }, [open]);
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [query, setQuery] = useState(""); const [bodyPart, setBodyPart] = useState(""); const [equipment, setEquipment] = useState(""); const [target, setTarget] = useState("");
  const [selected, setSelected] = useState<BMExercise | null>(null);
  useEffect(() => {
    if (!open) return;
    const restoreSearch = hadDetail.current && !selected;
    hadDetail.current = Boolean(selected);
    const frame = requestAnimationFrame(() => {
      if (selected) detailBackRef.current?.focus({ preventScroll: true });
      else if (restoreSearch) searchRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, selected]);
  const [visibleCount, setVisibleCount] = useState(EXERCISE_LIBRARY_PAGE_SIZE);
  useEffect(() => { if (!open || catalog) return; const controller = new AbortController(); fetch("/api/exercise-library", { signal: controller.signal }).then((response) => { if (!response.ok) throw new Error(); return response.json() as Promise<CatalogResponse>; }).then((body) => { setCatalogError(false); setCatalog(body); onMediaAvailabilityChange?.(body.mediaEnabled); }).catch(() => { if (!controller.signal.aborted) { setCatalogError(true); onMediaAvailabilityChange?.(false); } }); return () => controller.abort(); }, [catalog, onMediaAvailabilityChange, open, retry]);
  const filtered = useMemo(() => catalog ? filterExerciseLibrary(catalog.items, { query, bodyPart, equipment, targetMuscle: target }) : [], [bodyPart, catalog, equipment, query, target]);
  const scoped = useMemo(() => !integrated || view === "all" ? filtered : view === "favorites" ? filtered.filter(item => session.favorites.includes(item.id)) : session.recent.flatMap(id => filtered.filter(item => item.id === id)), [filtered, integrated, view, session.favorites, session.recent]);
  const visible = useMemo(() => paginateExerciseLibrary(scoped, visibleCount), [scoped, visibleCount]);
  const pickerRef = useRef<HTMLDivElement>(null);
  const resultsKeyboard = useResultNavigation(pickerRef, searchRef);
  const closeLevel = () => { if (selected) setSelected(null); else onClose(); };
  const dialogKeyboard = useDialogKeyboard(pickerRef, open, closeLevel, { priority: 90, autoFocus: false, dismissible: !busy });
  const resultLabel = query.trim() ? `${scoped.length.toLocaleString("es-AR")} resultados para “${query.trim()}”` : `${scoped.length.toLocaleString("es-AR")} resultados`;
  const previewRequest = useRef<AbortController | null>(null);
  useEffect(() => () => previewRequest.current?.abort(), []);
  async function inspect(item: BMExerciseSummary) {
    previewRequest.current?.abort();
    const controller = new AbortController(); previewRequest.current = controller; setFailure("");
    try {
      const response = await fetch(`/api/exercise-library/${encodeURIComponent(item.id)}`, { signal: controller.signal });
      if (!response.ok) throw new Error();
      const body = await response.json() as { exercise: BMExercise };
      if (!controller.signal.aborted) setSelected(body.exercise);
    } catch { if (!controller.signal.aborted) setFailure("No se pudo abrir la vista previa. Intentá nuevamente."); }
  }
  async function quickAdd(item: BMExerciseSummary) {
    if (busy || requestRef.current || Date.now() - lastAdd.current < 450) return;
    const controller = new AbortController(); requestRef.current = controller;
    setBusy(item.id); setFailure("");
    try { const response = await fetch(`/api/exercise-library/${encodeURIComponent(item.id)}`, { signal: controller.signal }); if (!response.ok) throw new Error(); const body = await response.json() as { exercise: BMExercise }; if (!controller.signal.aborted) { lastAdd.current = Date.now(); onSelect(body.exercise); session.used(item.id); setAddedId(item.id); setAdded(body.exercise.displayNameEs + " agregado"); } }
    catch { if (!controller.signal.aborted) setFailure("No se pudo agregar el ejercicio. Intentá nuevamente."); }
    finally { requestRef.current = null; if (!controller.signal.aborted) setBusy(""); }
  }

  function toggleSelection(item: BMExerciseSummary) {
    if (busy || requestRef.current) return;
    setSelection(current => current.some(value => value.id === item.id) ? current.filter(value => value.id !== item.id) : [...current, item]);
  }
  async function addSelection() {
    if (!onSelectMany || !selection.length || requestRef.current || Date.now()-lastAdd.current < 450) return;
    const controller = new AbortController(); requestRef.current = controller; setBusy('selection'); setFailure('');
    try {
      const exercises = await Promise.all(selection.map(async item => {
        const response = await fetch('/api/exercise-library/'+encodeURIComponent(item.id), { signal: controller.signal });
        if (!response.ok) throw new Error(); return (await response.json() as { exercise: BMExercise }).exercise;
      }));
      if (controller.signal.aborted) return;
      onSelectMany(exercises); exercises.forEach(item => session.used(item.id));
      lastAdd.current = Date.now(); setSelection([]); setAdded(exercises.length+' ejercicios agregados');
    } catch { if (!controller.signal.aborted) setFailure('No se pudo completar la selección. Tus ejercicios siguen seleccionados; intentá nuevamente.'); }
    finally { if (requestRef.current === controller) requestRef.current = null; if (!controller.signal.aborted) setBusy(''); }
  }
  const activeFilters = [bodyPart, equipment, target].filter(Boolean).length;
  if (!open) return null;
  return <div ref={pickerRef} tabIndex={-1} onKeyDown={event => { resultsKeyboard(event); if (!integrated) dialogKeyboard(event); else routineDrawerKeyboard(event); }}
    className={pickerStyles.picker+' '+(integrated ? 'routine-library-drawer exercise-picker' : 'fixed inset-0 z-[80] bg-black/80 p-2 sm:p-6')} role="dialog" aria-modal={!integrated} aria-label="Biblioteca de ejercicios BM">
    <div className="library-surface">
      <header className="library-header"><span className="library-icon"><BmRoutineIcon size={22}/></span><div><h2>Agregar ejercicios</h2><p>{catalog ? catalog.total.toLocaleString('es-AR')+' ejercicios disponibles' : catalogError ? 'Catálogo no disponible' : 'Cargando catálogo…'}</p></div><button type="button" onClick={closeLevel} aria-label={selected ? "Cerrar vista previa del ejercicio" : "Cerrar biblioteca de ejercicios"}>×</button></header>
      {selected && <div className="library-results"><button ref={detailBackRef} type="button" onClick={() => setSelected(null)}>← Volver a resultados</button><ExerciseDetail exercise={selected} mediaEnabled={Boolean(catalog?.mediaEnabled)} onSelect={exercise => { if (busy || copyBusy) return; onSelect(exercise); if (integrated) { session.used(exercise.id); setSelected(null); } else onClose(); }}/></div>}
      <div className="library-browser" hidden={Boolean(selected)}>
      <div className="library-tools"><SearchWithFilters className="exercise-picker-controls" search={<input ref={searchRef} data-keyboard-results-search data-keyboard-owned="true" type="search" aria-label="Buscar ejercicio" onKeyDown={event => { if(event.key==='Enter') event.preventDefault(); }} value={query} onChange={event => { setQuery(event.target.value); setVisibleCount(EXERCISE_LIBRARY_PAGE_SIZE); }} placeholder="Buscar ejercicio…"/>} activeCount={activeFilters}>
        <div className="exercise-picker-filters">{[[bodyPart,setBodyPart,catalog?.facets.bodyParts,'Parte corporal'],[equipment,setEquipment,catalog?.facets.equipment,'Equipamiento'],[target,setTarget,catalog?.facets.targets,'Músculo objetivo']].map(([value,setter,options,label]) => <select aria-label={label as string} key={label as string} value={value as string} onChange={event => { (setter as (value:string)=>void)(event.target.value); setVisibleCount(EXERCISE_LIBRARY_PAGE_SIZE); }}><option value="">{label as string}: todos</option>{(options as ExerciseLibraryFacet[]|undefined)?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>)}<button type="button" disabled={!activeFilters} onClick={() => { setBodyPart(''); setEquipment(''); setTarget(''); }}>Limpiar filtros</button></div>
      </SearchWithFilters>
      {integrated && <nav className="library-tabs" aria-label="Ejercicios de la sesión">{[['all','Biblioteca'],['recent','Recientes'],['favorites','Favoritos']].map(([key,label]) => <button key={key} type="button" aria-pressed={view===key} onClick={() => setView(key)}>{label}</button>)}</nav>}</div>
      <div className="library-results exercise-picker-results"><p role="status" className="library-feedback">{added}</p>{failure && <p role="alert">{failure}</p>}
      {catalogError && <p role="alert">No se pudo cargar el catálogo. <button type="button" onClick={() => { setCatalogError(false); setRetry(value=>value+1); }}>Reintentar</button></p>}
      <p className="library-count">{resultLabel}{integrated && view!=='all' ? ' · Esta sesión' : ''}</p>
      <div className={integrated ? 'routine-library-exercises' : 'library-grid'}>{visible.map(item => <LibraryDragCard key={item.id} className={"exercise-card"+(selection.some(value=>value.id===item.id)?" library-card-selected":"")} disabled={Boolean(busy)} source={integrated ? { kind:'exercise', title:item.displayNameEs, resolve:async signal => { const response=await fetch('/api/exercise-library/'+encodeURIComponent(item.id),{signal}); if(!response.ok) throw new Error(); return {kind:'exercise',exercise:(await response.json() as {exercise:BMExercise}).exercise}; }, done:()=>{lastAdd.current=Date.now();session.used(item.id);setAdded(item.displayNameEs+' agregado');} } : undefined}>
        <span className="library-icon">{getExerciseMediaUrl(item,'thumbnail',Boolean(catalog?.mediaEnabled)) ? <ExerciseThumbnail exercise={item} mediaEnabled={Boolean(catalog?.mediaEnabled)}/> : <BmRoutineIcon size={23}/>}</span>
        <div className="library-card-text"><strong>{item.displayNameEs}</strong><small>{[item.targetMuscleLabelEs,item.equipmentLabelEs].filter(Boolean).join(' · ')}</small></div>
        <div className="library-card-actions">
          {integrated && <button type="button" aria-label={'Favorito: '+item.displayNameEs} aria-pressed={session.favorites.includes(item.id)} onClick={()=>session.favorite(item.id)}>{session.favorites.includes(item.id)?'★':'☆'}</button>}
          <button type="button" data-keyboard-result aria-label={'Ver '+item.displayNameEs} onClick={()=>void inspect(item)}><BmEyeIcon size={17}/></button>
          {integrated && <button type="button" disabled={Boolean(busy)||copyBusy} onClick={event=>{if(event.detail<2)void quickAdd(item);}} aria-label={'Agregar '+item.displayNameEs}><BmPlusIcon size={18}/></button>}
          {integrated && onSelectMany && <button type="button" aria-label={'Seleccionar '+item.displayNameEs} aria-pressed={selection.some(value=>value.id===item.id)} disabled={Boolean(busy)||copyBusy} onClick={()=>toggleSelection(item)}>{selection.some(value=>value.id===item.id)?<BmCheckIcon size={18}/>:'□'}</button>}
        </div>
      </LibraryDragCard>)}</div>
      {catalog&&!visible.length&&<p className="library-empty">No encontramos ejercicios con esos filtros.</p>}
      {visible.length<scoped.length&&<button type="button" className="library-load-more" onClick={()=>setVisibleCount(current=>current+EXERCISE_LIBRARY_PAGE_SIZE)}>Cargar más</button>}
      </div>{integrated&&onSelectMany&&selection.length>0&&<footer className="library-selection"><span>Selección múltiple · {selection.length} seleccionados</span><button type="button" disabled={Boolean(busy)||copyBusy} onClick={()=>setSelection([])}>Cancelar selección</button><button type="button" disabled={Boolean(busy)||copyBusy} onClick={()=>void addSelection()}>{busy==='selection'?'Agregando…':'Agregar '+selection.length+' ejercicio'+(selection.length===1?'':'s')}</button></footer>}
      </div>
    </div>
  </div>;
}

export function matchesExerciseQuery(exercise: BMExerciseSummary, query: string) { return normalizeLibraryText(`${exercise.displayNameEs} ${exercise.name} ${exercise.equipmentLabelEs} ${exercise.equipment} ${exercise.targetMuscleLabelEs} ${exercise.targetMuscle}`).includes(normalizeLibraryText(query)); }
