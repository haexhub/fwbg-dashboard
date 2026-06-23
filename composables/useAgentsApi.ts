/**
 * Composable wrapper around fwbg-agents endpoints (proxied through
 * /api/agents/*). Used by the M1 Criteria page; will be extended in
 * later milestones for strategy lifecycle, paper trading, etc.
 */

export interface CriteriaBaselineQuantile {
  min: number;
  p25: number;
  p50: number;
  p75: number;
  max: number;
  mean: number;
  stdev: number;
  n: number;
}

export interface CriteriaBaseline {
  ran_at: string;
  test_results_dir?: string;
  runs_scanned: number;
  runs_with_elite: number;
  asset_class_counts: Record<string, number>;
  quantiles: Record<string, Record<string, CriteriaBaselineQuantile>>;
}

export interface CriteriaListResponse {
  asset_classes: string[];
  baseline: CriteriaBaseline | null;
}

export interface CriteriaDetailResponse {
  asset_class: string;
  criteria: Record<string, unknown>;
  yaml_text: string;
  path: string;
}

export interface CalibrationRunResponse {
  id: number;
  ran_at: string;
  runs_scanned: number;
  runs_with_elite: number;
  asset_classes_processed: Record<string, number>;
  baseline_path: string;
  criteria_files: string[];
}

export function useAgentsApi() {
  async function listCriteria(): Promise<CriteriaListResponse> {
    return $fetch<CriteriaListResponse>("/api/agents/criteria");
  }

  async function getCriteria(assetClass: string): Promise<CriteriaDetailResponse> {
    return $fetch<CriteriaDetailResponse>(
      `/api/agents/criteria/${encodeURIComponent(assetClass)}`,
    );
  }

  async function saveCriteria(
    assetClass: string,
    body: { yaml_text?: string; criteria?: Record<string, unknown> },
  ): Promise<{ asset_class: string; path: string; ok: boolean }> {
    return $fetch(`/api/agents/criteria/${encodeURIComponent(assetClass)}`, {
      method: "PUT",
      body,
    });
  }

  async function calibrate(): Promise<CalibrationRunResponse> {
    return $fetch<CalibrationRunResponse>("/api/agents/calibrate", {
      method: "POST",
    });
  }

  return { listCriteria, getCriteria, saveCriteria, calibrate };
}
