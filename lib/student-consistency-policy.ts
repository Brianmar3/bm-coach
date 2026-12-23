/** Server policy. No default tenant, wildcard, slug or display-name fallback. */
export function consistencyAllowedWorkspaceIds(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = env.CONSISTENCY_ALLOWED_WORKSPACE_IDS?.trim();
  if (!raw) return [];
  const ids = raw.split(',').map(id => id.trim());
  if (ids.some(id => !/^[A-Za-z0-9_-]{1,128}$/.test(id))) return [];
  return [...new Set(ids)];
}
export function consistencyWorkspaceAllowed(workspaceId: string, env: NodeJS.ProcessEnv = process.env) {
  return Boolean(workspaceId) && consistencyAllowedWorkspaceIds(env).includes(workspaceId);
}
export function consistencySendingAllowed(workspaceId: string, env: NodeJS.ProcessEnv = process.env) {
  return env.CONSISTENCY_NOTIFICATIONS_ENABLED === 'true' && consistencyWorkspaceAllowed(workspaceId, env);
}
