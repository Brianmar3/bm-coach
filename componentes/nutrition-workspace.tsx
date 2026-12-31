"use client";
import { usePortalTourRetry } from "@/componentes/use-portal-tour-retry";

import { recipeWithServings } from "@/lib/nutrition-recipe-servings";
import Link from "next/link";
import { BmBookIcon, BmCalendarIcon, BmCartIcon } from "@/componentes/icons";
import { PortalSectionHeading } from "@/componentes/portal-section-heading";
import { BmNutritionIcon } from "@/componentes/icons";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  NutritionContextSnapshot,
  NutritionPlanMeal,
  NutritionProfileData,
  NutritionRecipeResult,
  NutritionShoppingItem,
} from "@/types/nutrition-intelligence";

type JsonRecord = Record<string, unknown>;

const mealTypes = [
  "Desayuno",
  "Almuerzo",
  "Merienda",
  "Cena",
  "Preentrenamiento",
  "Postentrenamiento",
];

async function apiBody(response: Response) {
  const text = await response.text();
  if (!text) return {} as JsonRecord;
  try {
    return JSON.parse(text) as JsonRecord;
  } catch {
    return {} as JsonRecord;
  }
}

function asArray<T>(value: unknown) {
  return Array.isArray(value) ? (value as T[]) : [];
}

function dateLabel(value: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("es-AR");
}

function listText(value: string) {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

async function saveFavorite(contentType: string, contentId: string) {
  const response = await fetch("/api/portal/nutrition/favorites", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contentType, contentId }),
  });
  const body = await apiBody(response);
  if (!response.ok) throw new Error(String(body.error ?? "No se pudo guardar el favorito."));
  return String(body.message ?? "Guardado en favoritos.");
}

function PageHeader({
  title,
  description,
  back = "/portal/nutricion",
  icon = BmNutritionIcon,
}: {
  title: string;
  description: string;
  back?: string;
  icon?: typeof BmNutritionIcon;
}) {
  return (
    <PortalSectionHeading icon={icon} kicker="Nutrición" title={title} subtitle={description} action={<Link data-portal-tour="nutrition-back" href={back} className="text-xs font-bold text-[var(--brand-text)]">← Nutrición</Link>} />
  );
}

function Notice({ error, message }: { error: string; message: string }) {
  return (
    <>
      {error && <p role="alert" className="rounded-xl bg-red-400/10 p-3 text-sm text-red-300">{error}</p>}
      {message && <p role="status" className="rounded-xl bg-emerald-400/10 p-3 text-sm text-emerald-300">{message}</p>}
    </>
  );
}

function Loading() {
  return <div className="h-64 animate-pulse rounded-2xl bg-[var(--surface)]" aria-label="Cargando" />;
}

export function NutritionWorkspace({ slug }: { slug: string[] }) {
  return <div className="nutrition-workspace mx-auto max-w-5xl"><NutritionView slug={slug} /></div>;
}

function RecipeNavigation({ active }: { active: "ideas" | "saved" }) {
  return (
    <nav className="nutrition-recipe-nav" aria-label="Recetas">
      <Link aria-current={active === "ideas" ? "page" : undefined} href="/portal/nutricion/ideas">Explorar ideas</Link>
      <Link aria-current={active === "saved" ? "page" : undefined} href="/portal/nutricion/recetas">Mis recetas</Link>
    </nav>
  );
}

function NutritionView({ slug }: { slug: string[] }) {
  const view = slug[0] ?? "";
  const id = slug[1] ?? "";
  if (view === "preferencias") return <PreferencesView />;
  if (view === "ideas") return <IdeasView />;
  if (view === "recetas") return <RecipesView id={id} />;
  if (view === "despensa") return <PantryView />;
  if (view === "plan") return <PlansView id={id} />;
  if (view === "compras") return <ShoppingView id={id} />;
  if (view === "aprender") return <EducationView contentId={id} />;
  if (view === "favoritos") return <FavoritesView />;
  if (view === "historial") return <HistoryView />;
  if (view === "asistente") return <AssistantView conversationId={id} />;
  return (
    <div className="space-y-4">
      <PageHeader title="Nutrición" description="La sección solicitada no existe." />
      <Link href="/portal/nutricion" className="bm-button bm-button-primary inline-flex min-h-11 items-center rounded-xl px-4 font-bold">Volver al inicio</Link>
    </div>
  );
}

const emptyProfile: NutritionProfileData = {
  dietaryType: "",
  allergies: [],
  intolerances: [],
  restrictions: [],
  preferredFoods: [],
  dislikedFoods: [],
  budgetPreference: "",
  cookingTimeMinutes: null,
  cookingLevel: "",
  equipment: [],
  servings: 1,
  usualMealTimes: {},
  repetitionPreference: "",
  varietyPreference: "",
  locale: "es-AR",
  consentAt: null,
  personalizationEnabled: false,
  notificationPreferences: {},
  updatedAt: null,
};

function PreferencesView() {
  const [profile, setProfile] = useState(emptyProfile);
  const [context, setContext] = useState<NutritionContextSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/portal/nutrition/profile", { cache: "no-store" }),
      fetch("/api/portal/nutrition/context", { cache: "no-store" }),
    ]).then(async ([profileResponse, contextResponse]) => {
      const profileBody = await apiBody(profileResponse);
      const contextBody = await apiBody(contextResponse);
      if (!profileResponse.ok || !contextResponse.ok) throw new Error(String(profileBody.error ?? contextBody.error ?? "No se pudieron cargar tus preferencias."));
      setProfile((profileBody.profile as NutritionProfileData) ?? emptyProfile);
      setContext((contextBody.context as NutritionContextSnapshot) ?? null);
    }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : "No se pudieron cargar tus preferencias.");
    }).finally(() => setLoading(false));
  }, []);

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/portal/nutrition/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const body = await apiBody(response);
      if (!response.ok) throw new Error(String(body.error ?? "No se pudo guardar."));
      setProfile(body.profile as NutritionProfileData);
      setMessage("Preferencias actualizadas.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleConsent() {
    const enabled = !profile.personalizationEnabled;
    const response = await fetch("/api/portal/nutrition/consent", {
      method: enabled ? "PUT" : "DELETE",
      headers: { "Content-Type": "application/json" },
      body: enabled ? JSON.stringify({ personalizationEnabled: true }) : undefined,
    });
    const body = await apiBody(response);
    if (!response.ok) {
      setError(String(body.error ?? "No se pudo actualizar el consentimiento."));
      return;
    }
    setProfile((current) => ({
      ...current,
      personalizationEnabled: enabled,
      consentAt: enabled ? new Date().toISOString() : null,
    }));
    setMessage(enabled ? "Personalización activada." : "Personalización desactivada.");
  }

  async function clearPreferences() {
    if (!window.confirm("¿Eliminar tus preferencias alimentarias y desactivar la personalización? Tus recetas, planes, hábitos y evaluaciones se conservarán.")) return;
    const response = await fetch("/api/portal/nutrition/profile", {
      method: "DELETE",
    });
    const body = await apiBody(response);
    if (!response.ok) {
      setError(String(body.error ?? "No se pudieron eliminar."));
      return;
    }
    setProfile(emptyProfile);
    setMessage("Preferencias eliminadas.");
  }

  if (loading) return <Loading />;
  return (
    <div className="portal-nutrition-preferences">
      <PageHeader title="Preferencias alimentarias" description="Declaralas una vez y actualizalas cuando cambien. Las alergias y restricciones tienen prioridad absoluta." />
      <Notice error={error} message={message} />
      <div className="nutrition-preference-sections">
        <fieldset className="nutrition-preference-group"><legend>Alimentación</legend><div className="nutrition-field-grid">
          <SelectField label="Tipo de alimentación" value={profile.dietaryType} options={["", "Omnívora", "Vegetariana", "Vegana", "Otra"]} onChange={(value) => setProfile({ ...profile, dietaryType: value })} />
          <TextListField label="Alergias (declaración obligatoria si existen)" value={profile.allergies} onChange={(value) => setProfile({ ...profile, allergies: value })} placeholder="Ej: maní, huevo" />
          <TextListField label="Intolerancias" value={profile.intolerances} onChange={(value) => setProfile({ ...profile, intolerances: value })} placeholder="Ej: lactosa" />
          <TextListField label="Restricciones" value={profile.restrictions} onChange={(value) => setProfile({ ...profile, restrictions: value })} placeholder="Ej: sin gluten" />
          <details className="nutrition-food-preferences"><summary>Gustos y preferencias</summary><div className="nutrition-field-grid"><TextListField label="Alimentos que no consumís" value={profile.dislikedFoods} onChange={(value) => setProfile({ ...profile, dislikedFoods: value })} placeholder="Separados por coma" /><TextListField label="Alimentos preferidos" value={profile.preferredFoods} onChange={(value) => setProfile({ ...profile, preferredFoods: value })} placeholder="Separados por coma" /></div></details>
        </div></fieldset>
        <fieldset className="nutrition-preference-group"><legend>Organización y cocina</legend><div className="nutrition-field-grid nutrition-organization-fields">
          <SelectField label="Presupuesto" value={profile.budgetPreference} options={["", "Económico", "Moderado", "Flexible"]} onChange={(value) => setProfile({ ...profile, budgetPreference: value })} />
          <SelectField label="Nivel de cocina" value={profile.cookingLevel} options={["", "Inicial", "Intermedio", "Avanzado"]} onChange={(value) => setProfile({ ...profile, cookingLevel: value })} />
          <label className="text-sm text-[var(--foreground)]">Tiempo habitual para cocinar
          <input type="number" min={5} max={240} value={profile.cookingTimeMinutes ?? ""} onChange={(event) => setProfile({ ...profile, cookingTimeMinutes: event.target.value ? Number(event.target.value) : null })} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 outline-none focus:border-[var(--brand-text)]" />
        </label>
          <label className="text-sm text-[var(--foreground)]">Porciones habituales
          <input type="number" min={1} max={12} value={profile.servings} onChange={(event) => setProfile({ ...profile, servings: Number(event.target.value) || 1 })} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 outline-none focus:border-[var(--brand-text)]" />
        </label>
          <SelectField label="Repetición aceptada" value={profile.repetitionPreference} options={["", "Poca", "Moderada", "Alta"]} onChange={(value) => setProfile({ ...profile, repetitionPreference: value })} />
          <SelectField label="Variedad deseada" value={profile.varietyPreference} options={["", "Simple", "Equilibrada", "Variada"]} onChange={(value) => setProfile({ ...profile, varietyPreference: value })} />
          <div className="nutrition-equipment"><TextListField label="Equipamiento disponible" value={profile.equipment} onChange={(value) => setProfile({ ...profile, equipment: value })} placeholder="Ej: horno, microondas" /></div>
        </div></fieldset>
      </div>
        <fieldset className="nutrition-preference-group nutrition-reminders">
          <legend className="px-1 text-sm font-bold text-[var(--foreground)]">Recordatorios útiles</legend>
          <div className="nutrition-reminder-grid">
            {[
              ["habitReminder", "Hábito del día"],
              ["weeklyPlanning", "Planificación semanal"],
              ["activeList", "Lista activa"],
              ["newEvaluation", "Nueva evaluación"],
            ].map(([key, label]) => (
              <label key={key} className="nutrition-reminder">
                <input type="checkbox" checked={profile.notificationPreferences[key] === true} onChange={(event) => setProfile({ ...profile, notificationPreferences: { ...profile.notificationPreferences, [key]: event.target.checked } })} className="h-5 w-5 accent-[var(--brand-text)]" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="nutrition-preference-actions">
          <button type="button" onClick={save} disabled={saving} className="bm-button bm-button-primary min-h-12 w-full rounded-xl px-5 font-black disabled:opacity-50">{saving ? "Guardando…" : "Guardar preferencias"}</button>
          {profile.updatedAt && <button type="button" onClick={clearPreferences} className="mt-3 min-h-11 w-full rounded-xl border border-red-400/20 px-4 text-xs font-bold text-red-300">Eliminar preferencias</button>}
        </div>
      <section className="nutrition-privacy">
        <h2 className="font-bold">Privacidad y personalización</h2>
        <p className="mt-2 text-xs leading-5 text-[var(--foreground-muted)]">
          La personalización usa objetivo, evaluación, entrenamiento, hábitos y estas preferencias. Podés desactivarla cuando quieras; la guía local seguirá disponible.
        </p>
        <button type="button" onClick={toggleConsent} className="bm-button bm-button-secondary px-4">
          {profile.personalizationEnabled ? "Revocar consentimiento" : "Aceptar y activar IA personalizada"}
        </button>
      </section>
      <section id="datos-utilizados" className="nutrition-data scroll-mt-24">
        <h2 className="font-bold">Datos utilizados</h2>
        <div className="nutrition-data-grid">
          <Data label="Objetivo" value={context?.student.objective || "No registrado"} />
          <Data label="Evaluación" value={context?.evaluation ? dateLabel(context.evaluation.date) : "Sin evaluación"} />
          <Data label="Rutina activa" value={context?.training.routineName ?? "Sin rutina activa"} />
          <Data label="Horarios activos" value={String(context?.training.scheduledClasses.length ?? 0)} />
          <Data label="Asistencias recientes" value={String(context?.training.recentAttendances ?? 0)} />
          <Data label="Hábitos registrados" value={String(context?.habits.daysRegistered ?? 0)} />
        </div>
        <p className="mt-3 text-xs leading-5 text-[var(--foreground-muted)]">No se envían credenciales, datos administrativos ni información de otros clientes.</p>
      </section>
    </div>
  );
}

function IdeasView() {
  const [mealType, setMealType] = useState("Almuerzo");
  const [tags, setTags] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [ingredient, setIngredient] = useState("");
  const [budget, setBudget] = useState("");
  const [maxMinutes, setMaxMinutes] = useState(45);
  const [recipes, setRecipes] = useState<NutritionRecipeResult[]>([]);
  const [feedbackByRecipe, setFeedbackByRecipe] = useState<Record<string, string>>({});
  const [pendingFeedback, setPendingFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/portal/nutrition/feedback", { cache: "no-store" })
      .then(async (response) => response.ok ? apiBody(response) : null)
      .then((body) => {
        if (body?.selections && typeof body.selections === "object") {
          setFeedbackByRecipe(body.selections as Record<string, string>);
        }
      }).catch(() => {});
  }, []);

  async function generate() {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/portal/nutrition/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mealType, tags, search, ingredient, budget, maxMinutes, intention: "meal-ideas" }),
      });
      const body = await apiBody(response);
      if (!response.ok) throw new Error(String(body.error ?? "No pudimos generar opciones."));
      const data = body.data as { recipes?: NutritionRecipeResult[] };
      setRecipes(data.recipes ?? []);
      if (!data.recipes?.length) setMessage("No encontramos opciones compatibles. Revisá tus restricciones o probá otro filtro.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos generar opciones.");
    } finally {
      setLoading(false);
    }
  }

  async function saveRecipe(recipe: NutritionRecipeResult) {
    const response = await fetch("/api/portal/nutrition/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipe, source: "ideas" }),
    });
    const body = await apiBody(response);
    if (!response.ok) {
      setError(String(body.error ?? "No se pudo guardar."));
      return;
    }
    setMessage(`Guardaste “${recipe.title}”.`);
  }

  async function feedback(recipe: NutritionRecipeResult, signal: string) {
    const recipeId = recipe.id ?? recipe.title;
    setPendingFeedback(recipeId);
    setError("");
    try {
      const response = await fetch("/api/portal/nutrition/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeId, signal }),
      });
      const body = await apiBody(response);
      if (!response.ok) throw new Error(String(body.error ?? "No se pudo guardar tu preferencia."));
      setFeedbackByRecipe((current) => ({ ...current, [recipeId]: signal }));
      setMessage(`Guardamos tu opinión sobre “${recipe.title}”. Se tendrá en cuenta al pedir nuevas ideas.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar tu preferencia.");
    } finally {
      setPendingFeedback("");
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader icon={BmBookIcon} title="Recetas" description="Encontrá ideas por comida, ingrediente o tiempo disponible." />
      <RecipeNavigation active="ideas" />
      <Notice error={error} message={message} />
      <section data-portal-tour="nutrition-recipes-content" className="bm-surface nutrition-idea-filters">
          <label className="text-sm text-[var(--foreground)]">Buscar por nombre o ingrediente<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Ej: tortilla, pollo" className="mt-2 min-h-12 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 outline-none focus:border-[var(--brand-text)]" /></label>
        <details>
          <summary>Filtros</summary>
          <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="Comida" value={mealType} options={mealTypes} onChange={setMealType} />
          <SelectField label="Presupuesto" value={budget} options={["", "Económico", "Moderado", "Flexible"]} onChange={setBudget} />
          <label className="text-sm text-[var(--foreground)]">Ingrediente principal<input value={ingredient} onChange={(event) => setIngredient(event.target.value)} placeholder="Ej: arroz" className="mt-2 min-h-12 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 outline-none focus:border-[var(--brand-text)]" /></label>
          <label className="text-sm text-[var(--foreground)]">Tiempo máximo: {maxMinutes} min<input type="range" min={5} max={90} step={5} value={maxMinutes} onChange={(event) => setMaxMinutes(Number(event.target.value))} className="mt-3 w-full accent-[var(--brand-text)]" /></label>
          <div>
            <p className="text-sm text-[var(--foreground)]">Prioridades</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {["Rápido", "Económico", "Para llevar", "Sin cocinar", "Sin horno", "Vegetariana"].map((tag) => (
                <button key={tag} type="button" onClick={() => setTags((current) => current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag])} className={`min-h-11 rounded-full border px-3 text-xs font-bold ${tags.includes(tag) ? "border-[var(--brand-text)] bg-[var(--surface)] text-[var(--brand-text)]" : "border-[var(--border-soft)] text-[var(--foreground-muted)]"}`}>{tag}</button>
              ))}
            </div>
          </div>
        </div>
        </details>
        <button type="button" onClick={generate} disabled={loading} className="bm-button bm-button-primary mt-5 min-h-12 w-full rounded-xl font-black disabled:opacity-50">{loading ? "Generando opciones…" : recipes.length ? "Dame alternativas" : "Generar ideas"}</button>
      </section>
      {!loading && !recipes.length && <p className="bm-surface nutrition-idea-empty">Generá ideas para ver opciones con los ingredientes y el tiempo que tengas.</p>}
      <div className="nutrition-recipe-grid">
        {recipes.map((recipe) => {
          const recipeId = recipe.id ?? recipe.title;
          return <RecipeCard key={recipeId} recipe={recipe} actions={(adjusted) => <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => saveRecipe(adjusted)} className="bm-button bm-button-primary min-h-11 rounded-xl px-4 text-xs font-black">Guardar receta</button>
            {([ ["USEFUL", "Me sirve"], ["DISLIKE", "No me gusta"], ["RECENTLY_EATEN", "Ya la comí"], ["TOO_EXPENSIVE", "Muy cara"], ["TOO_DIFFICULT", "Difícil"], ["MISSING_INGREDIENTS", "No tengo eso"] ] as const).map(([signal, label]) => <button key={signal} type="button" disabled={pendingFeedback === recipeId} aria-pressed={feedbackByRecipe[recipeId] === signal} onClick={() => feedback(recipe, signal)} className={`min-h-11 rounded-xl border px-3 text-xs font-bold disabled:opacity-50 ${feedbackByRecipe[recipeId] === signal ? "border-[var(--brand-text)] bg-[var(--surface)] text-[var(--brand-text)]" : "border-[var(--border-soft)] text-[var(--foreground-muted)]"}`}>{pendingFeedback === recipeId ? "Guardando…" : label}</button>)}
          </div>} />;
        })}
      </div>
    </div>
  );
}

type StoredRecipe = NutritionRecipeResult & {
  id: string;
  isFavorite: boolean;
  rating: number | null;
  createdAt: string;
};

function RecipesView({ id }: { id: string }) {
  const [recipes, setRecipes] = useState<StoredRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const load = useCallback(async () => {
    const response = await fetch(`/api/portal/nutrition/recipes${id ? `?id=${encodeURIComponent(id)}` : ""}`, { cache: "no-store" });
    const body = await apiBody(response);
    if (!response.ok) throw new Error(String(body.error ?? "No se pudieron cargar las recetas."));
    setRecipes(asArray<StoredRecipe>(body.recipes));
  }, [id]);
  usePortalTourRetry(() => { setError(""); void load().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudo cargar.")); });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudieron cargar.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function update(recipe: StoredRecipe, input: JsonRecord) {
    const response = await fetch("/api/portal/nutrition/recipes", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: recipe.id, ...input }),
    });
    const body = await apiBody(response);
    if (!response.ok) return setError(String(body.error ?? "No se pudo actualizar."));
    setMessage("Receta actualizada.");
    await load();
  }
  async function remove(recipe: StoredRecipe) {
    if (!window.confirm(`¿Eliminar “${recipe.title}”?`)) return;
    const response = await fetch(`/api/portal/nutrition/recipes?id=${encodeURIComponent(recipe.id)}`, { method: "DELETE" });
    const body = await apiBody(response);
    if (!response.ok) return setError(String(body.error ?? "No se pudo eliminar."));
    setMessage("Receta eliminada.");
    await load();
  }
  async function shopping(recipe: StoredRecipe, servings?: number) {
    const response = await fetch("/api/portal/nutrition/shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipeIds: [recipe.id], servings, title: `Compras · ${recipe.title}` }),
    });
    const body = await apiBody(response);
    if (!response.ok) return setError(String(body.error ?? "No se pudo crear la lista."));
    window.location.assign(`/portal/nutricion/compras/${String((body.list as JsonRecord).id)}`);
  }
  if (loading) return <Loading />;
  const visibleRecipes = id ? recipes : recipes.filter((recipe) => {
    const searchable = `${recipe.title} ${recipe.ingredients.map((item) => item.name).join(" ")} ${recipe.tags.join(" ")}`.toLocaleLowerCase("es-AR");
    return (!query.trim() || searchable.includes(query.trim().toLocaleLowerCase("es-AR"))) &&
      (!filter || recipe.tags.some((tag) => tag.toLocaleLowerCase("es-AR").includes(filter.toLocaleLowerCase("es-AR"))));
  });
  return (
    <div className="space-y-4">
      <PageHeader title={id ? recipes[0]?.title ?? "Receta" : "Mis recetas"} description={id ? "Ingredientes, pasos, reemplazos y relación con tu objetivo." : "Tus recetas guardadas."} back={id ? "/portal/nutricion/recetas" : undefined} />
      <Notice error={error} message={message} />
      {!id && <RecipeNavigation active="saved" />}
      {!id && recipes.length > 0 && <section className="grid gap-3 bm-surface p-4 sm:grid-cols-2"><label className="text-sm text-[var(--foreground)]">Buscar<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nombre o ingrediente" className="mt-2 min-h-11 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3" /></label><SelectField label="Filtro" value={filter} options={["", "desayuno", "almuerzo", "cena", "económica", "vegetariana", "sin horno", "para llevar"]} onChange={setFilter} /></section>}
      {!visibleRecipes.length ? (
        <Empty text={recipes.length ? "Ninguna receta coincide con estos filtros." : "Aún no guardaste recetas."} action="Explorar ideas" href="/portal/nutricion/ideas" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visibleRecipes.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} detail={id === recipe.id} actions={(adjusted) =>
              <div className="flex flex-wrap gap-2">
                {!id && <Link href={`/portal/nutricion/recetas/${recipe.id}`} className="bm-button bm-button-primary min-h-11 rounded-xl px-4 py-3 text-xs font-black">Abrir receta</Link>}
                <button type="button" onClick={() => update(recipe, { isFavorite: !recipe.isFavorite })} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-4 text-xs font-bold text-[var(--brand-text)]">{recipe.isFavorite ? "Quitar favorito" : "Guardar favorito"}</button>
                <button type="button" onClick={() => shopping(recipe, adjusted.servings)} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-4 text-xs font-bold text-[var(--foreground)]">Generar lista</button>
                {!recipe.tags.includes("ficha:2") && <button type="button" onClick={() => update(recipe, { servings: Math.min(12, recipe.servings + 1) })} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-4 text-xs font-bold text-[var(--foreground)]">+ Porción</button>}
                <button type="button" onClick={() => remove(recipe)} className="min-h-11 rounded-xl border border-red-400/20 px-4 text-xs font-bold text-red-300">Eliminar</button>
              </div>
            } />
          ))}
        </div>
      )}
    </div>
  );
}

function PantryView() {
  const [ingredients, setIngredients] = useState("");
  const [result, setResult] = useState<JsonRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function generate() {
    const values = listText(ingredients);
    if (!values.length) return setError("Agregá al menos un ingrediente.");
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/portal/nutrition/pantry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredients: values, ingredientsText: ingredients }),
      });
      const body = await apiBody(response);
      if (!response.ok) throw new Error(String(body.error ?? "No se pudieron generar opciones."));
      setResult(body.data as JsonRecord);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudieron generar opciones.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="space-y-4">
      <PageHeader title="Cocinar con lo que tengo" description="Cargá ingredientes disponibles. Se guardan temporalmente durante 24 horas, no como inventario permanente." />
      <Notice error={error} message="" />
      <section className="bm-surface p-5">
        <label className="text-sm text-[var(--foreground)]">Ingredientes
          <textarea value={ingredients} onChange={(event) => setIngredients(event.target.value)} rows={4} maxLength={800} placeholder="Ej: arroz, huevo, tomate, lentejas" className="mt-2 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-3 outline-none focus:border-[var(--brand-text)]" />
        </label>
        <button type="button" onClick={generate} disabled={loading} className="bm-button bm-button-primary mt-4 min-h-12 w-full rounded-xl font-black disabled:opacity-50">{loading ? "Buscando opciones…" : "Buscar qué cocinar"}</button>
      </section>
      {result && (
        <div className="space-y-4">
          {asArray<string>(result.normalizedIngredients).length > 0 && <p className="rounded-xl border border-[var(--border-soft)] bg-black/30 p-3 text-xs text-[var(--foreground-muted)]">Entendimos: {asArray<string>(result.normalizedIngredients).join(", ")}.</p>}
          {asArray<string>(result.blockedIngredients).length > 0 && <p role="alert" className="rounded-xl bg-red-400/10 p-3 text-xs text-red-200">No usamos ingredientes incompatibles con tus restricciones: {asArray<string>(result.blockedIngredients).join(", ")}.</p>}
          <PantryGroup title="Podés cocinar ahora" values={asArray<{ recipe: NutritionRecipeResult; missing: string[] }>(result.canCookNow)} />
          <PantryGroup title="Te falta un ingrediente" values={asArray<{ recipe: NutritionRecipeResult; missing: string[] }>(result.missingOne)} />
          <PantryGroup title="Alternativas con reemplazo" values={asArray<{ recipe: NutritionRecipeResult; missing: string[] }>(result.alternatives)} />
        </div>
      )}
    </div>
  );
}

type StoredPlan = {
  id: string;
  startDate: string;
  endDate: string;
  status: string;
  active: boolean;
  meals: NutritionPlanMeal[];
  configuration?: { generatedRecipes?: NutritionRecipeResult[] };
};

function PlansView({ id }: { id: string }) {
  const [plans, setPlans] = useState<StoredPlan[]>([]);
  const [days, setDays] = useState(7);
  const [meals, setMeals] = useState(["Almuerzo", "Cena"]);
  const [budget, setBudget] = useState("");
  const [mode, setMode] = useState("Variada");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    const response = await fetch("/api/portal/nutrition/plans", { cache: "no-store" });
    const body = await apiBody(response);
    if (!response.ok) throw new Error(String(body.error ?? "No se pudieron cargar los planes."));
    const all = asArray<StoredPlan>(body.plans);
    setPlans(id ? all.filter((item) => item.id === id) : all);
  }, [id]);
  usePortalTourRetry(() => { setError(""); void load().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudo cargar.")); });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudieron cargar.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function generate() {
    setWorking(true);
    setError("");
    try {
      const response = await fetch("/api/portal/nutrition/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days, meals, budget, mode, startDate: new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }) }),
      });
      const body = await apiBody(response);
      if (!response.ok) throw new Error(String(body.error ?? "No se pudo generar."));
      setMessage("Planificación guardada.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo generar.");
    } finally { setWorking(false); }
  }
  async function update(plan: StoredPlan, payload: JsonRecord) {
    const response = await fetch("/api/portal/nutrition/plans", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: plan.id, ...payload }) });
    const body = await apiBody(response);
    if (!response.ok) return setError(String(body.error ?? "No se pudo actualizar."));
    setMessage(String(body.message ?? "Plan actualizado."));
    await load();
  }
  async function replaceMeal(plan: StoredPlan, meal: NutritionPlanMeal) {
    const response = await fetch("/api/portal/nutrition/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mealType: meal.mealType }) });
    const body = await apiBody(response);
    const recipe = ((body.data as { recipes?: NutritionRecipeResult[] } | undefined)?.recipes ?? []).find((item) => item.title !== meal.title);
    if (!response.ok || !recipe) return setError(String(body.error ?? "No encontramos un reemplazo compatible."));
    await update(plan, { meals: plan.meals.map((item) => item.id === meal.id ? { ...item, title: recipe.title } : item) });
  }
  async function createShopping(plan: StoredPlan) {
    const response = await fetch("/api/portal/nutrition/shopping", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mealPlanId: plan.id, title: `Compras del plan ${dateLabel(plan.startDate)}`, budgetMode: false }) });
    const body = await apiBody(response);
    if (!response.ok) return setError(String(body.error ?? "No se pudo crear la lista."));
    window.location.assign(`/portal/nutricion/compras/${String((body.list as JsonRecord).id)}`);
  }
  async function favorite(plan: StoredPlan) {
    try {
      setMessage(await saveFavorite("plan", plan.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar el favorito.");
    }
  }
  if (loading) return <Loading />;
  return (
    <div className="space-y-4">
      <PageHeader icon={BmCalendarIcon} title="Planificación semanal" description="Creá un plan estable. Las comidas guardadas no cambian automáticamente cuando cambia tu evaluación." />
      <Notice error={error} message={message} />
      {!id && (
        <section className="bm-surface-featured p-4">
          <h2 data-portal-tour="nutrition-plan-content" className="mb-3 font-bold">Organizá tu semana</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-[var(--foreground)]">Cantidad de días
              <input type="number" min={1} max={7} value={days} onChange={(event) => setDays(Number(event.target.value) || 7)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3" />
            </label>
            <div><p className="text-sm text-[var(--foreground)]">Comidas</p><div className="mt-2 flex flex-wrap gap-2">{mealTypes.slice(0, 4).map((item) => <button key={item} type="button" onClick={() => setMeals((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item])} className={`min-h-11 rounded-full border px-3 text-xs font-bold ${meals.includes(item) ? "border-yellow-400/30 text-[var(--brand-text)]" : "border-[var(--border-soft)] text-[var(--foreground-muted)]"}`}>{item}</button>)}</div></div>
            <SelectField label="Presupuesto" value={budget} options={["", "Económico", "Moderado", "Flexible"]} onChange={setBudget} />
            <SelectField label="Tipo de planificación" value={mode} options={["Variada", "Económica", "Rápida", "Pocas recetas", "Preparación anticipada"]} onChange={setMode} />
          </div>
          <button type="button" onClick={generate} disabled={working || !meals.length} className="bm-button bm-button-primary mt-5 min-h-12 w-full rounded-xl font-black disabled:opacity-50">{working ? "Generando plan…" : plans.length ? "Regenerar y guardar nuevo plan" : "Generar y guardar plan"}</button>
        </section>
      )}
      {!plans.length ? <Empty text="Todavía no organizaste tu semana." action="Crear planificación" href="/portal/nutricion/plan" /> : plans.map((plan) => (
        <section key={plan.id} className="bm-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-[11px] font-bold uppercase text-[var(--brand-text)]">{plan.active ? "Plan activo" : plan.status}</p><h2 className="mt-1 font-bold">{dateLabel(plan.startDate)} al {dateLabel(plan.endDate)}</h2></div>
            {!id && <Link href={`/portal/nutricion/plan/${plan.id}`} className="text-xs font-bold text-[var(--brand-text)]">Abrir →</Link>}
          </div>
          <div className="nutrition-plan-days mt-4">
            {[...new Set(plan.meals.map((meal) => meal.dateKey))].map((day) => <div key={day} className="nutrition-plan-day">
              <h3 className="text-xs font-bold text-[var(--brand-text)]">{dateLabel(day)}</h3>
              {plan.meals.filter((meal) => meal.dateKey === day).map((meal) => {
                const recipe = plan.configuration?.generatedRecipes?.find((item) => item.title === meal.title);
                return <div key={meal.id} className="nutrition-plan-meal">
                  <div className="min-w-0"><p className="text-[11px] text-[var(--foreground-muted)]">{meal.mealType}{meal.suggestedTime ? ` · ${meal.suggestedTime}` : ""}</p><p className="text-sm font-bold">{meal.title}</p>{recipe && <p className="text-[11px] text-[var(--foreground-muted)]">{recipe.servings} {recipe.servings === 1 ? "porción" : "porciones"} · {recipe.preparationMinutes} min</p>}
                    {id && recipe && <details className="nutrition-plan-recipe"><summary>Ver receta</summary><p>{recipe.ingredients.map((item) => `${item.name}${item.quantity !== null ? ` ${item.quantity} ${item.unit}` : ""}`).join(" · ")}</p><ol>{recipe.steps.map((step, index) => <li key={index}>{step}</li>)}</ol></details>}
                  </div>
                  {id && <div className="nutrition-plan-actions"><button type="button" onClick={() => update(plan, { meals: plan.meals.map((item) => item.id === meal.id ? { ...item, status: item.status === "COMPLETED" ? "PLANNED" : "COMPLETED" } : item) })} className="min-h-10 rounded-lg border border-[var(--border-soft)] px-3 text-[11px] font-bold">{meal.status === "COMPLETED" ? "Reabrir" : "Marcar realizada"}</button><button type="button" onClick={() => replaceMeal(plan, meal)} className="min-h-10 rounded-lg border border-[var(--border-soft)] px-3 text-[11px] font-bold text-[var(--brand-text)]">Reemplazar</button></div>}
                </div>;
              })}
            </div>)}
          </div>
          {id && <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => createShopping(plan)} className="bm-button bm-button-primary min-h-11 rounded-xl px-4 text-xs font-black">Generar lista</button><button type="button" onClick={() => favorite(plan)} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-4 text-xs font-bold text-[var(--brand-text)]">Guardar favorito</button><button type="button" onClick={() => update(plan, { action: "duplicate" })} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-4 text-xs font-bold">Duplicar</button><button type="button" onClick={() => update(plan, { action: "archive" })} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-4 text-xs font-bold text-[var(--foreground-muted)]">Archivar</button></div>}
        </section>
      ))}
    </div>
  );
}

type StoredList = { id: string; title: string; status: string; items: NutritionShoppingItem[]; updatedAt: string };

function ShoppingView({ id }: { id: string }) {
  const [lists, setLists] = useState<StoredList[]>([]);
  const [newItem, setNewItem] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    const response = await fetch("/api/portal/nutrition/shopping", { cache: "no-store" });
    const body = await apiBody(response);
    if (!response.ok) throw new Error(String(body.error ?? "No se pudieron cargar las listas."));
    const all = asArray<StoredList>(body.lists);
    setLists(id ? all.filter((item) => item.id === id) : all);
  }, [id]);
  usePortalTourRetry(() => { setError(""); void load().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudo cargar.")); });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudieron cargar.")).finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function create() {
    const response = await fetch("/api/portal/nutrition/shopping", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: `Compras · ${new Date().toLocaleDateString("es-AR")}` }) });
    const body = await apiBody(response);
    if (!response.ok) return setError(String(body.error ?? "No se pudo crear."));
    window.location.assign(`/portal/nutricion/compras/${String((body.list as JsonRecord).id)}`);
  }
  async function save(list: StoredList, items: NutritionShoppingItem[], action?: string) {
    const response = await fetch("/api/portal/nutrition/shopping", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: list.id, items, action }) });
    const body = await apiBody(response);
    if (!response.ok) return setError(String(body.error ?? "No se pudo actualizar."));
    setMessage("Lista actualizada.");
    await load();
  }
  async function favorite(list: StoredList) {
    try {
      setMessage(await saveFavorite("shopping", list.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar el favorito.");
    }
  }
  if (loading) return <Loading />;
  return (
    <div className="space-y-4">
      <PageHeader icon={BmCartIcon} title="Lista inteligente de compras" description="Agrupá ingredientes, marcá compras y mantené una lista reutilizable sin precios inventados." />
      <Notice error={error} message={message} />
      {!id && <section className="bm-surface-featured p-4"><h2 data-portal-tour="nutrition-shopping-content" className="mb-3 font-bold">Ingredientes para tus comidas</h2><button type="button" onClick={create} className="bm-button bm-button-primary min-h-12 rounded-xl px-4 font-black">Crear lista desde mis recetas</button></section>}
      {!lists.length ? <Empty text="No tenés una lista activa." action="Crear lista" href="/portal/nutricion/compras" /> : lists.map((list) => (
        <section key={list.id} className="bm-surface p-5">
          <div className="flex items-center justify-between gap-3"><div><p className="text-[11px] uppercase text-[var(--brand-text)]">{list.status === "ACTIVE" ? "Activa" : list.status === "ARCHIVED" ? "Archivada" : "Lista"}</p><h2 className="font-bold">{list.title}</h2></div>{!id && <Link href={`/portal/nutricion/compras/${list.id}`} className="text-xs font-bold text-[var(--brand-text)]">Abrir →</Link>}</div>
          {id && <>
            <div className="nutrition-shopping-groups mt-4">{[...new Set(list.items.map((item) => item.category || "Otros"))].map((category) => <div key={category} className="nutrition-shopping-group"><h3>{category}</h3>{list.items.filter((item) => (item.category || "Otros") === category).map((item) => <div key={item.id} className="nutrition-shopping-item"><input aria-label={`Marcar ${item.name}`} type="checkbox" checked={item.checked} onChange={() => save(list, list.items.map((current) => current.id === item.id ? { ...current, checked: !current.checked } : current))} className="h-5 w-5 accent-[var(--brand-text)]" /><div className="min-w-0 flex-1"><p className={`text-sm font-bold ${item.checked ? "text-[var(--foreground-muted)] line-through" : ""}`}>{item.name}</p><p className="text-[11px] text-[var(--foreground-muted)]">{item.quantity?.toLocaleString("es-AR", { maximumFractionDigits: 2 }) ?? "Sin cantidad"} {item.unit}{item.state && ` (${item.state})`}</p></div><button type="button" aria-label={`Eliminar ${item.name}`} onClick={() => save(list, list.items.filter((current) => current.id !== item.id))} className="min-h-10 min-w-10 rounded-lg text-red-300">×</button></div>)}</div>)}</div>
            <div className="mt-4 flex gap-2"><input value={newItem} onChange={(event) => setNewItem(event.target.value)} placeholder="Agregar alimento" className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3" /><button type="button" onClick={() => { const name = newItem.trim(); if (!name) return; void save(list, [...list.items, { id: `manual-${Date.now()}`, name, quantity: null, unit: "", category: "Otros", checked: false }]); setNewItem(""); }} className="bm-button bm-button-primary min-h-11 rounded-xl px-4 text-xs font-black">Agregar</button></div>
            <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => favorite(list)} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-4 text-xs font-bold text-[var(--brand-text)]">Guardar favorito</button><button type="button" onClick={() => save(list, list.items, "archive")} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-4 text-xs font-bold text-[var(--foreground-muted)]">Archivar lista</button></div>
          </>}
        </section>
      ))}
    </div>
  );
}

type EducationQuiz = { id: string; question: string; options: string[]; explanation: string };
type EducationItem = {
  id: string; category: string; title: string; summary: string; format: string; durationMinutes: number; level: string;
  tags: string[]; explanation: string[]; whyItMatters: string; examples: string[]; mistakes: string[]; application: string;
  challenge: string; keyPoints: string[]; professionalWarning?: string; quiz?: EducationQuiz;
  viewedAt: string | null; completedAt: string | null; favorite: boolean; lastSection: string;
  quizAttempt: { selectedAnswer: number; correct: boolean; answeredAt: string } | null;
};
type EducationSummary = { completed: number; total: number; percentage: number; continueContentId: string | null; recommendedIds: string[] };
function EducationView({ contentId }: { contentId: string }) {
  const [content, setContent] = useState<EducationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<EducationSummary>({ completed: 0, total: 0, percentage: 0, continueContentId: null, recommendedIds: [] });
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    const response = await fetch("/api/portal/nutrition/education", { cache: "no-store" });
    const body = await apiBody(response);
    if (!response.ok) throw new Error(String(body.error ?? "No se pudo cargar."));
    const loadedContent = asArray<EducationItem>(body.content);
    setContent(loadedContent);
    if (body.progress && typeof body.progress === "object") setSummary(body.progress as EducationSummary);
    setLoading(false);
    const opened = contentId ? loadedContent.find((item) => item.id === contentId) : null;
    if (opened && !opened.viewedAt) {
      void fetch("/api/portal/nutrition/education", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contentId: opened.id, lastSection: "inicio" }) });
    }
  }, [contentId]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((reason: unknown) => { setLoading(false); setError(reason instanceof Error ? reason.message : "No se pudo cargar."); });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function update(item: EducationItem, payload: JsonRecord) {
    setError("");
    const response = await fetch("/api/portal/nutrition/education", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contentId: item.id, ...payload }) });
    const body = await apiBody(response);
    if (!response.ok) return setError(String(body.error ?? "No se pudo actualizar."));
    if (body.quizResult && typeof body.quizResult === "object") {
      const result = body.quizResult as { correct: boolean; explanation: string };
      setQuizFeedback(`${result.correct ? "¡Correcto!" : "Todavía no."} ${result.explanation}`);
    } else if (payload.completed === true) setMessage("Contenido marcado como completado.");
    await load();
  }
  const selected = content.find((item) => item.id === contentId);
  const categories = useMemo(() => [...new Set(content.map((item) => item.category))], [content]);
  const filtered = useMemo(() => content.filter((item) => {
    const needle = query.trim().toLocaleLowerCase("es");
    const matchesText = !needle || `${item.title} ${item.summary} ${item.tags.join(" ")}`.toLocaleLowerCase("es").includes(needle);
    const matchesCategory = !category || item.category === category;
    const matchesStatus = !status || (status === "favorites" ? item.favorite : status === "completed" ? Boolean(item.completedAt) : status === "pending" ? !item.completedAt : true);
    return matchesText && matchesCategory && matchesStatus;
  }), [category, content, query, status]);

  if (loading) return <Loading />;
  if (contentId && content.length && !selected) return <div className="space-y-4"><PageHeader title="Contenido no encontrado" description="La lectura solicitada no está disponible." back="/portal/nutricion/aprender" /><Empty text="Podés seguir explorando la biblioteca." action="Volver a Aprendizaje" href="/portal/nutricion/aprender" /></div>;
  if (selected) return (
    <div className="space-y-4 pb-8">
      <PageHeader title={selected.title} description={`${selected.format} · ${selected.durationMinutes} minutos · Nivel ${selected.level}`} back="/portal/nutricion/aprender" />
      <Notice error={error} message={message} />
      <div className="sticky top-2 z-10 rounded-xl border border-[var(--border-soft)] bg-black/95 p-3"><div className="flex items-center justify-between text-xs"><span className="font-bold text-[var(--brand-text)]">Tu progreso general</span><span>{summary.percentage}%</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-800"><div className="bm-button bm-button-primary h-full" style={{ width: `${summary.percentage}%` }} /></div></div>
      <article className="rounded-3xl border border-[var(--border-soft)] bg-[var(--surface)] p-5 sm:p-8">
        <p className="text-base leading-7 text-[var(--foreground)]">{selected.summary}</p>
        <nav className="mt-6 rounded-2xl bg-[var(--surface)] p-4" aria-label="Índice"><p className="text-xs font-black uppercase text-[var(--brand-text)]">En esta lectura</p><ol className="mt-2 grid gap-1 text-sm text-[var(--foreground-muted)] sm:grid-cols-2"><li>1. Explicación</li><li>2. Por qué importa</li><li>3. Ejemplos argentinos</li><li>4. Aplicación práctica</li></ol></nav>
        <section id="explicacion" className="mt-8"><h2 className="text-xl font-black">Explicación principal</h2>{selected.explanation.map((paragraph) => <p key={paragraph} className="mt-3 text-sm leading-7 text-[var(--foreground)]">{paragraph}</p>)}</section>
        <section className="mt-8"><h2 className="text-xl font-black">Por qué importa</h2><p className="mt-3 text-sm leading-7 text-[var(--foreground)]">{selected.whyItMatters}</p></section>
        <section className="mt-8"><h2 className="text-xl font-black">Ejemplos argentinos</h2><ul className="mt-3 space-y-2">{selected.examples.map((value) => <li key={value} className="rounded-xl bg-[var(--surface)] p-3 text-sm text-[var(--foreground)]">{value}</li>)}</ul></section>
        <section className="mt-8 grid gap-4 sm:grid-cols-2"><div className="rounded-2xl border border-red-400/10 bg-red-400/5 p-4"><h2 className="font-black text-red-200">Errores frecuentes</h2><ul className="mt-3 space-y-2 text-sm text-[var(--foreground-muted)]">{selected.mistakes.map((value) => <li key={value}>• {value}</li>)}</ul></div><div className="rounded-2xl border border-yellow-400/10 bg-[var(--surface)] p-4"><h2 className="font-black text-[var(--brand-text)]">Aplicación práctica</h2><p className="mt-3 text-sm leading-6 text-[var(--foreground)]">{selected.application}</p></div></section>
        <section className="bm-button bm-button-primary mt-6 rounded-2xl p-5"><p className="text-xs font-black uppercase">Mini desafío</p><p className="mt-2 font-bold">{selected.challenge}</p></section>
        <section className="mt-8"><h2 className="text-xl font-black">Puntos clave</h2><ul className="mt-3 space-y-2 text-sm text-[var(--foreground)]">{selected.keyPoints.map((value) => <li key={value}>✓ {value}</li>)}</ul></section>
        {selected.professionalWarning && <p className="mt-6 rounded-xl border border-[var(--border-soft)] p-4 text-xs leading-6 text-[var(--foreground-muted)]">{selected.professionalWarning}</p>}
        {selected.quiz && <section className="mt-8 rounded-2xl border border-[var(--border-soft)] p-5"><p className="text-xs font-black uppercase text-[var(--brand-text)]">Mini cuestionario</p><h2 className="mt-2 font-bold">{selected.quiz.question}</h2>{selected.quizAttempt && <p className={`mt-2 text-xs ${selected.quizAttempt.correct ? "text-emerald-300" : "text-[var(--brand-text)]"}`}>Último intento guardado: {selected.quizAttempt.correct ? "correcto" : "para revisar"}</p>}<div className="mt-4 space-y-2">{selected.quiz.options.map((option, index) => <label key={option} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-[var(--surface)] p-3 text-sm"><input type="radio" name={selected.quiz!.id} checked={quizChoice === index} onChange={() => setQuizChoice(index)} className="accent-[var(--brand-text)]" />{option}</label>)}</div><button type="button" disabled={quizChoice === null} onClick={() => quizChoice !== null && update(selected, { questionId: selected.quiz!.id, selectedAnswer: quizChoice })} className="bm-button bm-button-primary mt-4 min-h-11 rounded-xl px-4 text-xs font-black disabled:opacity-50">Responder</button>{quizFeedback && <p role="status" className="mt-3 rounded-xl bg-[var(--surface)] p-3 text-sm text-[var(--foreground)]">{quizFeedback}</p>}</section>}
        <div className="mt-8 grid gap-2 sm:grid-cols-2"><button type="button" onClick={() => update(selected, { completed: !selected.completedAt })} className="bm-button bm-button-primary min-h-12 rounded-xl px-4 text-sm font-black">{selected.completedAt ? "Marcar como pendiente" : "Marcar como completado"}</button><button type="button" onClick={() => update(selected, { favorite: !selected.favorite })} className="min-h-12 rounded-xl border border-yellow-400/30 px-4 text-sm font-bold text-[var(--brand-text)]">{selected.favorite ? "★ Guardado" : "☆ Guardar"}</button></div>
      </article>
      <Link href="/portal/nutricion/aprender" className="inline-flex min-h-11 items-center font-bold text-[var(--brand-text)]">← Siguiente contenido desde la biblioteca</Link>
    </div>
  );
  return (
    <div className="space-y-4">
      <PageHeader title="Aprendizaje nutricional" description="Una biblioteca práctica para entender decisiones cotidianas, entrenar con energía y construir hábitos sostenibles." />
      <Notice error={error} message={message} />
      <section className="bm-surface p-5"><div className="flex items-end justify-between gap-4"><div><p className="text-xs font-bold text-[var(--brand-text)]">Tu progreso</p><p className="mt-1 text-2xl font-black">{summary.percentage}%</p><p className="text-xs text-[var(--foreground-muted)]">{summary.completed} de {summary.total} completados</p></div>{summary.continueContentId && <Link href={`/portal/nutricion/aprender/${summary.continueContentId}`} className="bm-button bm-button-primary min-h-11 rounded-xl px-4 py-3 text-xs font-black">Continuar aprendiendo</Link>}</div><div className="mt-4 h-2 overflow-hidden rounded-full bg-zinc-800"><div className="bm-button bm-button-primary h-full" style={{ width: `${summary.percentage}%` }} /></div></section>
      <section className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-[var(--surface)] p-4"><p className="text-xs text-[var(--foreground-muted)]">Guardados</p><p className="mt-1 text-xl font-black">{content.filter((item) => item.favorite).length}</p></div><div className="rounded-xl bg-[var(--surface)] p-4"><p className="text-xs text-[var(--foreground-muted)]">Completados</p><p className="mt-1 text-xl font-black">{summary.completed}</p></div><div className="rounded-xl bg-[var(--surface)] p-4"><p className="text-xs text-[var(--foreground-muted)]">Temas pendientes</p><p className="mt-1 text-xl font-black">{summary.total - summary.completed}</p></div></section>
      <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)]/60 p-4"><h2 className="font-black">Recomendado para tu objetivo</h2><div className="mt-3 flex gap-3 overflow-x-auto pb-2">{summary.recommendedIds.map((id) => content.find((item) => item.id === id)).filter((item): item is EducationItem => Boolean(item)).map((item) => <Link key={item.id} href={`/portal/nutricion/aprender/${item.id}`} className="min-w-[240px] rounded-xl border border-yellow-400/15 bg-[var(--surface)] p-4"><p className="text-[11px] uppercase text-[var(--brand-text)]">{item.category}</p><p className="mt-2 font-bold">{item.title}</p><p className="mt-2 text-xs text-[var(--foreground-muted)]">{item.format} · {item.durationMinutes} min</p></Link>)}</div></section>
      <section><h2 className="font-black">Categorías</h2><div className="mt-3 flex flex-wrap gap-2">{categories.map((value) => <button key={value} type="button" onClick={() => setCategory(category === value ? "" : value)} className={`min-h-10 rounded-full border px-3 text-xs font-bold ${category === value ? "border-yellow-400 bg-yellow-400 text-black" : "border-[var(--border-soft)] text-[var(--foreground)]"}`}>{value}</button>)}</div></section>
      <section className="sticky top-2 z-10 grid gap-2 rounded-2xl border border-[var(--border-soft)] bg-black/95 p-3 sm:grid-cols-3"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar tema o alimento" className="min-h-11 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 text-sm" /><select value={category} onChange={(event) => setCategory(event.target.value)} className="min-h-11 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 text-sm"><option value="">Todas las categorías</option>{categories.map((value) => <option key={value}>{value}</option>)}</select><select value={status} onChange={(event) => setStatus(event.target.value)} className="min-h-11 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 text-sm"><option value="">Todos</option><option value="pending">Pendientes</option><option value="favorites">Guardados</option><option value="completed">Completados</option></select></section>
      {!filtered.length ? <Empty text="No encontramos contenidos con esos filtros." action="Ver todos" href="/portal/nutricion/aprender" /> : <div className="grid gap-3 lg:grid-cols-2">{filtered.map((item) => <article key={item.id} className="bm-surface p-5"><div className="flex items-center justify-between gap-2"><p className="text-[11px] font-bold uppercase text-[var(--brand-text)]">{item.category}</p>{item.completedAt && <span className="text-xs text-emerald-300">Completado ✓</span>}</div><h2 className="mt-2 text-lg font-black">{item.title}</h2><p className="mt-2 text-sm leading-6 text-[var(--foreground-muted)]">{item.summary}</p><div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[var(--foreground-muted)]"><span className="rounded-full bg-[var(--surface)] px-2 py-1">{item.format}</span><span className="rounded-full bg-[var(--surface)] px-2 py-1">{item.durationMinutes} min</span><span className="rounded-full bg-[var(--surface)] px-2 py-1">Nivel {item.level}</span></div><div className="mt-4 flex gap-2"><Link href={`/portal/nutricion/aprender/${item.id}`} onClick={() => { if (!item.viewedAt) void update(item, { lastSection: "inicio" }); }} className="bm-button bm-button-primary inline-flex min-h-11 flex-1 items-center justify-center rounded-xl px-4 text-xs font-black">{item.viewedAt && !item.completedAt ? "Continuar" : "Leer"}</Link><button type="button" aria-label={item.favorite ? "Quitar guardado" : "Guardar"} onClick={() => update(item, { favorite: !item.favorite })} className="min-h-11 min-w-11 rounded-xl border border-[var(--border-soft)] text-[var(--brand-text)]">{item.favorite ? "★" : "☆"}</button></div></article>)}</div>}
    </div>
  );
}

type Favorite = { id: string; contentType: string; contentId: string; label: string; createdAt: string };
function FavoritesView() {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const response = await fetch("/api/portal/nutrition/favorites", { cache: "no-store" });
    const body = await apiBody(response);
    if (!response.ok) throw new Error(String(body.error ?? "No se pudieron cargar."));
    setFavorites(asArray<Favorite>(body.favorites));
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudieron cargar."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function remove(id: string) {
    const response = await fetch(`/api/portal/nutrition/favorites?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!response.ok) return setError(String((await apiBody(response)).error ?? "No se pudo eliminar."));
    await load();
  }
  function favoriteHref(item: Favorite) {
    if (item.contentType === "recipe") return `/portal/nutricion/recetas/${item.contentId}`;
    if (item.contentType === "plan") return `/portal/nutricion/plan/${item.contentId}`;
    if (item.contentType === "shopping") return `/portal/nutricion/compras/${item.contentId}`;
    if (item.contentType === "education") return `/portal/nutricion/aprender/${item.contentId}`;
    return "/portal/nutricion";
  }
  return <div className="space-y-4"><PageHeader title="Favoritos" description="Tus recetas, planes, listas y contenidos elegidos en un solo lugar." /><Notice error={error} message="" />{!favorites.length ? <Empty text="Todavía no guardaste favoritos." action="Explorar recetas" href="/portal/nutricion/ideas" /> : <div className="space-y-2">{favorites.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-4"><Link href={favoriteHref(item)} className="min-w-0 flex-1 rounded-lg focus-visible:outline-2 focus-visible:outline-yellow-300"><p className="truncate font-bold">{item.label}</p><p className="text-[11px] uppercase text-[var(--foreground-muted)]">{item.contentType}</p></Link><button type="button" onClick={() => remove(item.id)} className="min-h-11 rounded-xl border border-red-400/20 px-4 text-xs font-bold text-red-300">Quitar</button></div>)}</div>}</div>;
}

type HistoryItem = { id: string; type: string; title: string; createdAt: string };
function HistoryView() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    const response = await fetch("/api/portal/nutrition/history", { cache: "no-store" });
    const body = await apiBody(response);
    if (!response.ok) throw new Error(String(body.error ?? "No se pudo cargar."));
    setHistory(asArray<HistoryItem>(body.history));
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudo cargar."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  async function clear() {
    if (!window.confirm("¿Eliminar recetas, planes, listas, conversaciones e historial de Nutrición? Las evaluaciones y hábitos diarios no se borrarán.")) return;
    const response = await fetch("/api/portal/nutrition/history?all=true", { method: "DELETE" });
    const body = await apiBody(response);
    if (!response.ok) return setError(String(body.error ?? "No se pudo eliminar."));
    setMessage("Historial de Nutrición eliminado.");
    await load();
  }
  async function remove(item: HistoryItem) {
    if (!window.confirm(`¿Eliminar "${item.title}" del historial?`)) return;
    const response = await fetch(`/api/portal/nutrition/history?id=${encodeURIComponent(item.id)}&type=${encodeURIComponent(item.type)}`, { method: "DELETE" });
    const body = await apiBody(response);
    if (!response.ok) {
      setError(String(body.error ?? "No se pudo eliminar el elemento."));
      return;
    }
    setHistory((current) => current.filter((currentItem) => !(currentItem.id === item.id && currentItem.type === item.type)));
    setMessage(String(body.message ?? "Elemento eliminado."));
  }
  return <div className="space-y-4"><PageHeader title="Historial" description="Recetas, planes, listas, recomendaciones y conversaciones, separados de tus evaluaciones." /><Notice error={error} message={message} />{history.length ? <><button type="button" onClick={clear} className="min-h-11 rounded-xl border border-red-400/20 px-4 text-xs font-bold text-red-300">Borrar historial completo</button><div className="space-y-2">{history.map((item) => <article key={`${item.type}-${item.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-4"><div className="min-w-0"><p className="text-[11px] font-bold uppercase text-[var(--brand-text)]">{item.type}</p><p className="mt-1 truncate font-bold">{item.title}</p><p className="mt-1 text-xs text-[var(--foreground-muted)]">{new Date(item.createdAt).toLocaleString("es-AR")}</p></div><button type="button" onClick={() => remove(item)} className="min-h-11 shrink-0 rounded-xl border border-red-400/20 px-3 text-xs font-bold text-red-300">Eliminar</button></article>)}</div></> : <Empty text="Todavía no hay actividad en tu historial." action="Volver a Nutrición" href="/portal/nutricion" />}</div>;
}

type Conversation = { id: string; title: string; messages: Array<{ id: string; role: string; content: string; createdAt: string }> };
export function AssistantView({ conversationId, embedded = false }: { conversationId: string; embedded?: boolean }) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [fallbackNotice, setFallbackNotice] = useState("");
  const [usage, setUsage] = useState<{ limit: number; remaining: number } | null>(null);
  const suggestions = ["¿Qué puedo comer antes de entrenar?", "Dame una cena económica.", "¿Qué preparo con lo que tengo?", "¿Cómo mejoro mi hidratación?", "Explicame para qué sirve la proteína."];
  useEffect(() => {
    const query = conversationId ? `?conversationId=${encodeURIComponent(conversationId)}` : "";
    fetch(`/api/portal/nutrition/assistant${query}`, { cache: "no-store" }).then(async (response) => {
      const body = await apiBody(response);
      if (!response.ok) throw new Error(String(body.error ?? "No se pudo cargar."));
      if (conversationId) setConversation(asArray<Conversation>(body.conversations)[0] ?? null);
      if (body.usage && typeof body.usage === "object") setUsage(body.usage as { limit: number; remaining: number });
    }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudo cargar."));
  }, [conversationId]);
  async function send(value = question) {
    const clean = value.trim();
    if (!clean || sending) return;
    setSending(true);
    setError("");
    setFallbackNotice("");
    try {
      const response = await fetch("/api/portal/nutrition/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: clean, conversationId: conversation?.id || conversationId || undefined, requestKey: crypto.randomUUID() }) });
      const body = await apiBody(response);
      if (!response.ok) throw new Error(String(body.error ?? "No pudimos responder en este momento."));
      const next = body.conversation as Conversation;
      setConversation(next);
      if (body.usage && typeof body.usage === "object") setUsage(body.usage as { limit: number; remaining: number });
      setFallbackNotice(typeof body.fallbackNotice === "string" ? body.fallbackNotice : "");
      setQuestion("");
      if (!embedded && !conversationId) window.history.replaceState(null, "", `/portal/nutricion/asistente/${next.id}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos responder.");
    } finally { setSending(false); }
  }
  return (
    <div className="space-y-4">
      {!embedded && <PageHeader title="Asistente de Nutrición" description="Consultá sobre comidas, hidratación y organización diaria." />}
      <Notice error={error} message="" />
      <section className="bm-surface nutrition-chat" aria-label="Conversación de Nutrición">
        <p className="text-xs text-[var(--foreground-muted)]">{usage ? "Usando tu objetivo, preferencias y evaluación actual." : "Guía local de nutrición general. Las preguntas libres pueden tener respuestas limitadas."} <Link href="/portal/nutricion/preferencias#datos-utilizados" className="font-bold text-[var(--brand-text)]">Ver datos utilizados</Link></p>
        {usage && <p className={`mt-3 rounded-xl p-3 text-xs font-bold ${usage.remaining <= 2 ? "bg-[var(--surface)] text-[var(--brand-text)]" : "bg-[var(--surface)] text-[var(--foreground)]"}`}>{usage.remaining === 0 ? "Alcanzaste tus consultas de IA por hoy. Mañana vas a poder volver a conversar. Mientras tanto, podés seguir usando tus recetas, planes, listas y contenidos educativos." : usage.remaining <= 2 ? `Te quedan ${usage.remaining} consultas de IA hoy` : `${usage.remaining} consultas de IA disponibles hoy`}</p>}
        {fallbackNotice && <p role="status" className="mt-3 rounded-xl border border-yellow-400/15 bg-[var(--surface)] p-3 text-xs leading-5 text-[var(--brand-text)]">{fallbackNotice}</p>}
        {!conversation?.messages.length && <div className="nutrition-chat-suggestions">{suggestions.map((item) => <button key={item} type="button" onClick={() => send(item)} className="min-h-11 rounded-full border border-[var(--border-soft)] px-3 text-left text-xs font-bold text-[var(--brand-text)]">{item}</button>)}</div>}
        {conversation?.messages.length ? <div className="nutrition-chat-messages" role="log" aria-label="Mensajes">{conversation.messages.map((item) => (
          <div key={item.id} className="nutrition-chat-message" data-author={item.role === "USER" ? "user" : "assistant"}>
            <strong>{item.role === "USER" ? "Vos" : "Asistente"}</strong><p>{item.content}</p>
          </div>
        ))}</div> : null}
        <div data-portal-tour="assistant-content" className="nutrition-chat-composer"><label className="min-w-0 flex-1 text-xs text-[var(--foreground-muted)]">Tu pregunta<textarea value={question} onChange={(event) => setQuestion(event.target.value)} disabled={usage?.remaining === 0} maxLength={800} rows={2} className="mt-1 w-full resize-none rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--brand-text)] disabled:opacity-50" placeholder="Contame qué necesitás organizar…" /></label><button type="button" onClick={() => send()} disabled={sending || !question.trim() || usage?.remaining === 0} className="bm-button bm-button-primary min-h-12 rounded-xl px-4 text-xs font-black disabled:opacity-50">{sending ? "Enviando…" : "Enviar"}</button></div>
      </section>
      <p className="rounded-xl border border-[var(--border-soft)] p-3 text-xs leading-5 text-[var(--foreground-muted)]">Esta orientación no diagnostica ni reemplaza una consulta profesional. Las consultas clínicas se derivan de forma segura.</p>
    </div>
  );
}

function RecipeCard({ recipe, onSave, actions, detail = false }: { recipe: NutritionRecipeResult; onSave?: () => void; actions?: ReactNode | ((adjusted: NutritionRecipeResult) => ReactNode); detail?: boolean }) {
  const [portionOverride, setPortionOverride] = useState<number | null>(null);
  const curated = recipe.tags.includes("ficha:2");
  const servings = curated ? portionOverride ?? recipe.servings : recipe.servings;
  const adjusted = recipeWithServings(recipe, servings);
  const minutes = (key: string) => recipe.tags.find((tag) => tag.startsWith("ficha-" + key + ":"))?.split(":")[1];
  const labels = curated ? recipe.tags.filter((tag) => ["económica", "vegetariana", "rápida", "sin cocinar", "sin horno", "para llevar", "rendidora"].includes(tag)) : [];
  const budget = recipe.budgetLevel === "VERY_LOW" ? "Muy económica" : recipe.budgetLevel === "LOW" ? "Económica" : recipe.budgetLevel === "MODERATE" ? "Moderada" : recipe.budgetLevel === "HIGH" ? "Más costosa" : "";
  return <article className="min-w-0 bm-surface nutrition-recipe-card" data-detail={detail}><div className="nutrition-recipe-heading"><span className="nutrition-recipe-emblem"><BmBookIcon size={34} aria-hidden="true" /></span><div className="min-w-0"><h2 className="text-lg font-black">{recipe.title}</h2><p className="mt-1 text-xs text-[var(--foreground-muted)]">{curated ? <>Preparación {minutes("preparacion")} min · Cocción {minutes("coccion")} min{minutes("reposo") && <> · Reposo {minutes("reposo")} min</>}</> : <>{recipe.preparationMinutes} min · {recipe.difficulty}</>} · {servings} porción/es{budget ? ` · ${budget}` : ""}</p></div></div><p className="mt-3 text-sm leading-6 text-[var(--foreground)]">{recipe.description}</p>
    {labels.length > 0 && <p className="mt-2 text-xs font-bold text-[var(--brand-text)]">{labels.join(" · ")}</p>}
    <details className="nutrition-recipe-ingredients" open={detail || undefined}><summary className="text-xs font-bold uppercase text-[var(--brand-text)]">Ingredientes</summary>{curated && <label className="inline-flex items-center gap-2 text-sm">Porciones <select aria-label="Porciones" className="min-h-11 rounded-lg border border-[var(--border-soft)] bg-[var(--surface)] px-2" value={servings} onChange={(event) => setPortionOverride(Number(event.target.value))}>{Array.from({ length: 12 }, (_, index) => <option key={index + 1}>{index + 1}</option>)}</select></label>}
      <ul className="mt-2 space-y-1 text-sm text-[var(--foreground-muted)]">{adjusted.ingredients.map((item, index) => <li key={`${item.name}-${index}`}>{item.quantity === null ? "—" : curated ? item.quantity.toLocaleString("es-AR", { maximumFractionDigits: 2 }) : item.quantity} {item.unit} · {item.name}{item.state ? " (" + item.state + ")" : ""}{item.optional ? " (opcional)" : ""}</li>)}</ul></details>{(detail || curated) && <details className="nutrition-recipe-ingredients" open={detail || undefined}><summary className="text-xs font-bold uppercase text-[var(--brand-text)]">Preparación</summary><ol className="mt-2 space-y-2 text-sm leading-6 text-[var(--foreground)]">{recipe.steps.map((step, index) => <li key={step}><span className="mr-2 text-[var(--brand-text)]">{index + 1}.</span>{step}</li>)}</ol>{recipe.substitutions.length > 0 && <div className="mt-4 rounded-xl bg-[var(--surface)] p-3"><h3 className="text-xs font-bold text-[var(--brand-text)]">Reemplazos</h3>{recipe.substitutions.map((item) => <p key={item.ingredient} className="mt-1 text-xs text-[var(--foreground-muted)]">{item.ingredient} → {item.replacement}</p>)}</div>}</details>}<p className="mt-4 text-xs leading-5 text-[var(--foreground-muted)]">{recipe.rationale}</p><div className="mt-4">{typeof actions === "function" ? actions(adjusted) : actions ?? (onSave && <button type="button" onClick={onSave} className="bm-button bm-button-primary min-h-11 rounded-xl px-4 text-xs font-black">Guardar receta</button>)}</div></article>;
}

function PantryGroup({ title, values }: { title: string; values: Array<{ recipe: NutritionRecipeResult; missing: string[] }> }) {
  return <section><h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-[var(--brand-text)]">{title}</h2>{values.length ? <div className="grid gap-3 lg:grid-cols-2">{values.map((item) => <article key={item.recipe.title} className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-4"><h3 className="font-bold">{item.recipe.title}</h3><p className="mt-1 text-xs text-[var(--foreground-muted)]">{item.recipe.preparationMinutes} min</p>{item.missing.length > 0 && <p className="mt-2 text-xs text-[var(--brand-text)]">Falta: {item.missing.join(", ")}</p>}<Link href={`/portal/nutricion/ideas?tipo=${encodeURIComponent(item.recipe.tags[0] ?? "")}`} className="mt-3 inline-flex min-h-10 items-center text-xs font-bold text-[var(--brand-text)]">Ver alternativas →</Link></article>)}</div> : <p className="rounded-xl border border-dashed border-[var(--border-soft)] p-4 text-sm text-[var(--foreground-muted)]">No hay opciones seguras en esta categoría.</p>}</section>;
}

function TextListField({ label, value, onChange, placeholder }: { label: string; value: string[]; onChange: (value: string[]) => void; placeholder: string }) {
  return <label className="text-sm text-[var(--foreground)]">{label}<input value={value.join(", ")} onChange={(event) => onChange(listText(event.target.value))} placeholder={placeholder} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 outline-none focus:border-[var(--brand-text)]" /></label>;
}
function SelectField({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (value: string) => void }) {
  return <label className="text-sm text-[var(--foreground)]">{label}<select value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 outline-none focus:border-[var(--brand-text)]">{options.map((option) => <option key={option || "none"} value={option}>{option || "Seleccionar"}</option>)}</select></label>;
}
function Data({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-[var(--surface)] p-3"><p className="text-[11px] uppercase tracking-wide text-[var(--foreground-muted)]">{label}</p><p className="mt-1 text-sm font-bold text-[var(--foreground)]">{value}</p></div>;
}
function Empty({ text, action, href }: { text: string; action: string; href: string }) {
  return <div className="bm-surface border-dashed p-6 text-center"><p className="text-sm text-[var(--foreground-muted)]">{text}</p><Link href={href} className="bm-button bm-button-primary mt-4 inline-flex min-h-11 items-center rounded-xl px-4 text-xs font-black">{action}</Link></div>;
}
