import { fwbgAgentsFetch } from "~/server/utils/fwbg-agents-api";

export default defineEventHandler(async (event) => {
  const assetClass = getRouterParam(event, "asset_class");
  if (!assetClass) {
    throw createError({ statusCode: 400, statusMessage: "asset_class required" });
  }
  const body = await readBody<{ yaml_text?: string; criteria?: Record<string, unknown> }>(event);
  return fwbgAgentsFetch<{ asset_class: string; path: string; ok: boolean }>(
    `/criteria/${encodeURIComponent(assetClass)}`,
    {
      method: "PUT",
      body: JSON.stringify(body),
    },
  );
});
