import { personalizedWeeklyGoal, type PersonalizedWeeklyGoal } from "./personalized-weekly-goal.ts";

export type RoutineManagementOverview = {
  clientsWithoutRoutine: string[];
  assignedClients: number;
  routines: Record<string, { clients: { studentId: string; name: string; goal: PersonalizedWeeklyGoal; latestSessionDate: string }[] }>;
};

type Client = { id: string; name: string };
type Routine = { id: string; days: { id: string; dayNumber: number }[]; assignments: { studentId: string }[] };
type Session = { id: string; studentId: string; routineId: string | null; dayId: string | null; routineDayNumberSnapshot: number; date: string; status: string };

export function clientsWithoutRoutineFilter<T extends { id: string; firstName: string; lastName: string }>(clients: T[], missingIds: string[], query: string, studentId: string) {
  const missing = new Set(missingIds);
  const normalized = query.trim().toLocaleLowerCase("es");
  return clients.filter(client => missing.has(client.id) && (studentId === "todos" || client.id === studentId)
    && `${client.firstName} ${client.lastName}`.toLocaleLowerCase("es").includes(normalized));
}

/** Inputs are workspace-scoped, eligible clients and current routines (newest first). */
export function routineManagementOverview(today: string, clients: Client[], routines: Routine[], sessions: Session[]): RoutineManagementOverview {
  const current = new Map<string, Routine>();
  const byClient = new Map<string, Session[]>();
  const eligible = new Set(clients.map(client => client.id));
  for (const routine of routines) for (const assignment of routine.assignments) {
    if (eligible.has(assignment.studentId) && !current.has(assignment.studentId)) current.set(assignment.studentId, routine);
  }
  for (const session of sessions) {
    if (session.status !== "COMPLETED" || session.date > today || current.get(session.studentId)?.id !== session.routineId) continue;
    const related = byClient.get(session.studentId) ?? [];
    related.push(session);
    byClient.set(session.studentId, related);
  }
  const result: RoutineManagementOverview = { clientsWithoutRoutine: [], assignedClients: current.size, routines: {} };
  for (const client of clients) {
    const routine = current.get(client.id);
    if (!routine) { result.clientsWithoutRoutine.push(client.id); continue; }
    const related = byClient.get(client.id) ?? [];
    const entry = result.routines[routine.id] ?? { clients: [] };
    entry.clients.push({ studentId: client.id, name: client.name, goal: personalizedWeeklyGoal(today, routine, related),
      latestSessionDate: related.reduce((latest, session) => session.date > latest ? session.date : latest, "") });
    result.routines[routine.id] = entry;
  }
  return result;
}
