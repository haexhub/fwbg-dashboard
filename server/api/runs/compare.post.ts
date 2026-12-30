/**
 * POST /api/runs/compare
 * Proxy to fwbg API: compare multiple runs side-by-side.
 * Body: { run_ids: string[] }
 */
export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  return fwbgFetch("/api/runs/compare", {
    method: "POST",
    body: JSON.stringify(body),
  });
});
