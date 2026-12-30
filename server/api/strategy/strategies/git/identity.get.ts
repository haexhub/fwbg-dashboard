/**
 * GET /api/strategy/strategies/git/identity
 * Proxy to fwbg API: get current git author identity.
 */
export default defineEventHandler(async () => {
  return fwbgFetch<{ name: string; email: string }>("/api/strategies/git/identity");
});
