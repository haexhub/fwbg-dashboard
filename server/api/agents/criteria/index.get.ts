import { fwbgAgentsFetch } from "~/server/utils/fwbg-agents-api";

export default defineEventHandler(async () => {
  return fwbgAgentsFetch<{
    asset_classes: string[];
    baseline: {
      ran_at: string;
      runs_scanned: number;
      runs_with_elite: number;
      asset_class_counts: Record<string, number>;
      quantiles: Record<string, Record<string, Record<string, number>>>;
    } | null;
  }>("/criteria");
});
