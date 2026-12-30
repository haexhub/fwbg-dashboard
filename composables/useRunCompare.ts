export interface CompareAssetMetrics {
  pnl: number;
  win_rate: number;
  sharpe: number;
  calmar: number;
  trades: number;
  profit_factor: number;
  avg_win: number;
  avg_loss: number;
  max_drawdown: number;
  annual_return: number;
}

export interface CompareAsset {
  symbol: string;
  status?: string;
  metrics?: CompareAssetMetrics;
  best_config?: Record<string, unknown>;
  tr_trace?: number[];
  fold_summary?: {
    n_folds?: number;
    successful_folds?: number;
    profitable_folds?: number;
    fold_stability?: number;
    mean_win_rate?: number;
    std_win_rate?: number;
    mean_pnl?: number;
    std_pnl?: number;
  };
}

export interface CompareRunAggregate {
  total_pnl: number;
  avg_win_rate: number;
  avg_sharpe: number;
  avg_calmar: number;
  avg_profit_factor: number;
  total_trades: number;
  asset_count: number;
  profitable_count: number;
}

export interface CompareRun {
  run_id: string;
  timestamp?: string;
  description?: string;
  timeframe?: string;
  strategy_name?: string;
  strategy?: Record<string, unknown>;
  assets: Record<string, CompareAsset>;
  aggregate?: CompareRunAggregate;
}

export interface CompareResult {
  runs: CompareRun[];
  all_symbols: string[];
}

export function useRunCompare(runIds: Ref<string[]>) {
  const loading = ref(false);
  const error = ref<string | null>(null);
  const data = ref<CompareResult | null>(null);

  async function load() {
    if (runIds.value.length < 2) return;
    loading.value = true;
    error.value = null;
    try {
      data.value = await $fetch<CompareResult>("/api/runs/compare", {
        method: "POST",
        body: { run_ids: runIds.value },
      });
    } catch (e: unknown) {
      error.value = e instanceof Error ? e.message : "Failed to load comparison";
    } finally {
      loading.value = false;
    }
  }

  watch(runIds, load, { immediate: true });

  return { data, loading, error, reload: load };
}
