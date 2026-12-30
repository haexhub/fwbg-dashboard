// ──────────────────────────────────────────────
// Grid Detail — Backtest-specific data from fwbg backend
// ──────────────────────────────────────────────

export interface GridDetail {
  symbol: string;
  status: string;
  total_combinations: number;
  selected_config?: Record<string, unknown>;
  best_config?: Record<string, unknown>; // used for not_significant assets
  walk_forward?: WalkForwardResult;
  monte_carlo?: MonteCarloResult;

  // Trade analytics (MAE/MFE, SL/TP potential)
  trade_analytics?: TradeAnalyticsData;

  // Unified metrics (top-level, merged from unified_metrics.json)
  pnl?: number;
  win_rate?: number;
  rrr?: number;
  sharpe?: number;
  calmar?: number;
  trades?: number;
  annual_return?: number;
  test_period_years?: number;
  max_drawdown?: number;
  final_equity?: number;
  risk_per_trade?: number;
  profit_factor?: number;
  avg_win?: number;
  avg_loss?: number;
  n_wins?: number;
  n_losses?: number;
  n_long?: number;
  n_short?: number;
}

export interface WalkForwardResult {
  n_folds: number;
  successful_folds: number;
  mean_win_rate: number;
  mean_pnl: number;
  total_trades: number;
  fold_details: FoldDetail[];
}

/** Dict format (newer runs): { result: 1|-1, pnl_raw: number } */
export interface TradeTraceDict {
  result: number;
  pnl_raw: number;
}

/** Trace entries can be plain numbers (1/-1, older runs) or dicts (newer runs) */
export type TradeTraceEntry = number | TradeTraceDict;

/** Normalized trace used internally after parsing both formats */
export interface NormalizedTrace {
  result: 1 | -1;
  pnl: number; // actual P&L if available, 0 otherwise
  hasPnl: boolean; // true if pnl_raw was available
}

export interface FoldDetail {
  fold_id: number;
  test_pnl: number;
  test_win_rate: number;
  test_trades: number;
  test_size?: number; // number of bars in test period
  test_trades_trace: TradeTraceEntry[];
  best_config?: Record<string, unknown>;
  test_start?: string;
  test_end?: string;
}

export interface DistributionStats {
  mean: number;
  median: number;
  max: number;
  p75?: number;
  p90?: number;
}

export interface SlPotential {
  losers_analyzed: number;
  would_reach_tp: number;
  recovery_rate: number;
  required_mae?: DistributionStats;
  bars_to_tp?: { mean: number; median: number; max: number };
}

export interface TpPotential {
  winners_analyzed: number;
  with_significant_continuation: number;
  continuation_rate: number;
  continuation_mfe: DistributionStats;
  reversal_depth: { mean: number; median: number };
}

export interface DirectionStats {
  total: number;
  wins: number;
  win_rate: number;
  pnl: number;
  mae: DistributionStats | null;
  mfe: DistributionStats | null;
}

export interface TradeAnalyticsData {
  n_winners: number;
  n_losers: number;
  mae_winners: DistributionStats | null;
  mae_losers: DistributionStats | null;
  mfe_winners: DistributionStats | null;
  mfe_losers: DistributionStats | null;
  sl_potential?: SlPotential;
  tp_potential?: TpPotential;
  ct_breakdown?: Record<string, { wins: number; losses: number; pnl: number; total: number; win_rate: number }>;
  long_stats?: DirectionStats;
  short_stats?: DirectionStats;
}

export interface MonteCarloResult {
  p_value: number;
  is_significant: string;
  percentile: number;
  equity_median: number;
  equity_p5: number;
  equity_p95: number;
  bankruptcy_rate: number;
}
