import { fwbgAgentsFetch } from "~/server/utils/fwbg-agents-api";

export default defineEventHandler(async (event) => {
  const assetClass = getRouterParam(event, "asset_class");
  if (!assetClass) {
    throw createError({ statusCode: 400, statusMessage: "asset_class required" });
  }
  return fwbgAgentsFetch<{
    asset_class: string;
    criteria: Record<string, unknown>;
    yaml_text: string;
    path: string;
  }>(`/criteria/${encodeURIComponent(assetClass)}`);
});
