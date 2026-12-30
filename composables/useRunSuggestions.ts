import type { RunDetail } from "~/types/strategy";
import type { PerformanceData } from "~/types/performance";
import type { GridDetail } from "~/types/grid-detail";

export interface Recommendation {
  id: string;
  title: string;
  description: string;
  impact: "high" | "medium" | "low";
  color: string;
  apply?: (strategy: Record<string, any>) => void;
}

/**
 * Generates strategic run-level recommendations based on overall performance
 * metrics, strategy config, and walk-forward stability.
 */
export function useRunSuggestions(
  detail: Ref<RunDetail | null>,
  performance: Ref<PerformanceData | null>,
  gridDetails: Ref<GridDetail[]>,
) {
  const recommendations = computed<Recommendation[]>(() => {
    const d = detail.value;
    const p = performance.value;
    if (!d || !p) return [];

    const recs: Recommendation[] = [];
    const strategy = d.strategy;
    const featureSelection = strategy?.pipeline?.feature_selection ?? [];

    // Collect WF stats across all assets
    const assets = d.assets ?? {};
    let totalFolds = 0;
    let successfulFolds = 0;
    for (const asset of Object.values(assets)) {
      totalFolds += asset.walk_forward?.n_folds ?? 0;
      successfulFolds += asset.walk_forward?.successful_folds ?? 0;
    }

    // ── 1. Feature Selection: increase stability threshold ──
    const stabilityStep = featureSelection.find(
      (s) => s.name === "stability",
    );
    const currentThreshold =
      (stabilityStep?.params?.threshold as number) ?? null;

    if (
      currentThreshold != null &&
      currentThreshold < 0.5 &&
      (p.profitFactor < 1.3 || (p.sharpeRatio ?? 0) < 0.5)
    ) {
      const newThreshold = Math.min(currentThreshold + 0.2, 0.6);
      recs.push({
        id: "tighten-stability-threshold",
        title: "Feature Selection verschaerfen",
        description: `Stability Threshold ${currentThreshold} ist niedrig bei PF ${p.profitFactor} / Sharpe ${p.sharpeRatio?.toFixed(2) ?? "–"}. Auf ${newThreshold} erhoehen, um nur robuste Features zu behalten.`,
        impact: p.profitFactor < 1.2 ? "high" : "medium",
        color: "text-cyan-400",
        apply: (s) => {
          const step = s.pipeline?.feature_selection?.find(
            (fs: any) => fs.name === "stability",
          );
          if (step?.params) step.params.threshold = newThreshold;
        },
      });
    }

    // ── 2. Correlation filter: tighten ──
    const corrStep = featureSelection.find(
      (s) => s.name === "correlation_filter",
    );
    const currentCorr =
      (corrStep?.params?.max_correlation as number) ?? null;

    if (currentCorr != null && currentCorr > 0.6) {
      const newCorr = Math.max(currentCorr - 0.15, 0.5);
      recs.push({
        id: "tighten-correlation-filter",
        title: "Korrelationsfilter verschaerfen",
        description: `max_correlation ${currentCorr} laesst korrelierte Features durch. Auf ${newCorr.toFixed(2)} reduzieren fuer unabhaengigere Signale.`,
        impact: "medium",
        color: "text-cyan-400",
        apply: (s) => {
          const step = s.pipeline?.feature_selection?.find(
            (fs: any) => fs.name === "correlation_filter",
          );
          if (step?.params) step.params.max_correlation = newCorr;
        },
      });
    }

    // ── 3. Bootstrap rounds: increase for stability ──
    const currentBootstrap =
      (stabilityStep?.params?.n_bootstrap as number) ?? null;
    const failedFolds = totalFolds - successfulFolds;

    if (
      currentBootstrap != null &&
      currentBootstrap < 12 &&
      failedFolds > 0
    ) {
      const newBootstrap = Math.min(currentBootstrap + 5, 20);
      recs.push({
        id: "increase-bootstrap",
        title: "Mehr Bootstrap-Runden",
        description: `n_bootstrap ${currentBootstrap} bei ${failedFolds} fehlgeschlagenen Folds. Auf ${newBootstrap} erhoehen fuer stabilere Feature-Auswahl.`,
        impact: failedFolds >= 2 ? "high" : "medium",
        color: "text-cyan-400",
        apply: (s) => {
          const step = s.pipeline?.feature_selection?.find(
            (fs: any) => fs.name === "stability",
          );
          if (step?.params) step.params.n_bootstrap = newBootstrap;
        },
      });
    }

    // ── 4. Walk-Forward instability (informational) ──
    if (totalFolds > 0 && failedFolds > 0) {
      const pct = Math.round((successfulFolds / totalFolds) * 100);
      recs.push({
        id: "wf-instability",
        title: "Walk-Forward Instabilitaet",
        description: `Nur ${successfulFolds}/${totalFolds} Folds erfolgreich (${pct}%). Strategie ist nicht ueber alle Marktphasen robust. OOS-Size oder min_trades im naechsten Run erhoehen.`,
        impact: failedFolds >= 2 ? "high" : "medium",
        color: "text-orange-400",
      });
    }

    // ── 5. Weak risk/reward ratio (informational) ──
    if (
      p.maxDrawdownPct > 20 &&
      p.annualReturn != null &&
      p.annualReturn < p.maxDrawdownPct * 0.5
    ) {
      recs.push({
        id: "weak-risk-reward",
        title: "Schwaches Risiko/Rendite-Verhaeltnis",
        description: `${p.annualReturn.toFixed(1)}% Jahresrendite bei ${p.maxDrawdownPct.toFixed(1)}% Max Drawdown. Rendite sollte mindestens die Haelfte des Drawdowns betragen.`,
        impact: p.annualReturn < p.maxDrawdownPct * 0.3 ? "high" : "medium",
        color: "text-orange-400",
      });
    }

    return recs;
  });

  return { recommendations };
}
