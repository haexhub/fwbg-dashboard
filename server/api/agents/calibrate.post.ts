import { fwbgAgentsFetch } from "~/server/utils/fwbg-agents-api";

export default defineEventHandler(async () => {
  return fwbgAgentsFetch<{
    id: number;
    ran_at: string;
    runs_scanned: number;
    runs_with_elite: number;
    asset_classes_processed: Record<string, number>;
    baseline_path: string;
    criteria_files: string[];
  }>("/calibrate", { method: "POST" });
});
