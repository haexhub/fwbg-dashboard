/**
 * PUT /api/strategy/strategies/git/identity
 * Proxy to fwbg API: set git author identity.
 * Body: { name: string, email: string }
 */
export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  return fwbgFetch<{ status: string; name: string; email: string }>(
    "/api/strategies/git/identity",
    { method: "PUT", body: JSON.stringify(body) },
  );
});
