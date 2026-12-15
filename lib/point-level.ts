/** The historical point tiers shown by the trainer ranking. */
export function pointLevel(total: number) {
  return total >= 500 ? "Hito" : total >= 250 ? "Progreso" : total >= 100 ? "Constancia" : "Inicio";
}
