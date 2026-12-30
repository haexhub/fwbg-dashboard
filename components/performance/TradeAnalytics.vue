<script setup lang="ts">
import type { TradeAnalyticsData, DistributionStats } from "~/types/grid-detail";
import { useStrategyDraftStore } from "~/stores/strategyDraft";

interface Recommendation {
  id: string;
  title: string;
  description: string;
  impact: "high" | "medium" | "low";
  color: string;
  apply: (strategy: Record<string, any>) => void;
}

interface ExternalRecommendation {
  id: string;
  title: string;
  description: string;
  impact: "high" | "medium" | "low";
  color: string;
  apply?: (strategy: Record<string, any>) => void;
}

const props = defineProps<{
  data: TradeAnalyticsData | null;
  strategyName?: string;
  extraRecommendations?: ExternalRecommendation[];
}>();

const draft = useStrategyDraftStore();

function fmt(v: number | undefined | null, decimals = 1): string {
  if (v == null) return "-";
  return v.toFixed(decimals);
}

function pct(v: number | undefined | null): string {
  if (v == null) return "-";
  return `${Math.round(v * 100)}%`;
}

function pnlColor(v: number): string {
  return v > 0 ? "text-green-500" : v < 0 ? "text-red-500" : "text-gray-400";
}

const slRecoveryColor = computed(() => {
  const rate = props.data?.sl_potential?.recovery_rate ?? 0;
  if (rate >= 0.3) return "text-yellow-400";
  if (rate >= 0.15) return "text-gray-300";
  return "text-gray-500";
});

const tpContinuationColor = computed(() => {
  const rate = props.data?.tp_potential?.continuation_rate ?? 0;
  if (rate >= 0.5) return "text-yellow-400";
  if (rate >= 0.3) return "text-gray-300";
  return "text-gray-500";
});

interface MaeRow {
  label: string;
  winners: string;
  losers: string;
}

const maeComparison = computed<MaeRow[]>(() => {
  const w = props.data?.mae_winners;
  const l = props.data?.mae_losers;
  if (!w && !l) return [];
  return [
    { label: "Avg", winners: fmt(w?.mean), losers: fmt(l?.mean) },
    { label: "Median", winners: fmt(w?.median), losers: fmt(l?.median) },
    { label: "P75", winners: fmt(w?.p75), losers: fmt(l?.p75) },
    { label: "P90", winners: fmt(w?.p90), losers: fmt(l?.p90) },
    { label: "Max", winners: fmt(w?.max), losers: fmt(l?.max) },
  ];
});

// ── Recommendations engine ──

const impactColor: Record<string, string> = {
  high: "text-green-400",
  medium: "text-yellow-400",
  low: "text-gray-400",
};

const impactBadge: Record<string, string> = {
  high: "success",
  medium: "warning",
  low: "neutral",
};

const recommendations = computed<Recommendation[]>(() => {
  const recs: Recommendation[] = [];
  const d = props.data;
  if (!d) return recs;

  // 1. Direction: remove losing side
  if (d.long_stats && d.short_stats) {
    const longPnl = d.long_stats.pnl;
    const shortPnl = d.short_stats.pnl;

    if (shortPnl < 0 && longPnl > 0 && Math.abs(shortPnl) > longPnl * 0.3) {
      const lostPct = Math.round((Math.abs(shortPnl) / (longPnl + Math.abs(shortPnl))) * 100);
      recs.push({
        id: "remove-shorts",
        title: "Shorts entfernen",
        description: `Shorts verlieren ${fmt(Math.abs(shortPnl), 0)} Punkte (${lostPct}% des Long-Gewinns). Nur Long handeln.`,
        impact: lostPct > 50 ? "high" : "medium",
        color: "text-red-400",
        apply: (s) => {
          s.model.trade_directions = ["long"];
        },
      });
    }

    if (longPnl < 0 && shortPnl > 0 && Math.abs(longPnl) > shortPnl * 0.3) {
      const lostPct = Math.round((Math.abs(longPnl) / (shortPnl + Math.abs(longPnl))) * 100);
      recs.push({
        id: "remove-longs",
        title: "Longs entfernen",
        description: `Longs verlieren ${fmt(Math.abs(longPnl), 0)} Punkte (${lostPct}% des Short-Gewinns). Nur Short handeln.`,
        impact: lostPct > 50 ? "high" : "medium",
        color: "text-red-400",
        apply: (s) => {
          s.model.trade_directions = ["short"];
        },
      });
    }
  }

  // 2. CT optimization from ct_breakdown
  if (d.ct_breakdown) {
    const entries = Object.entries(d.ct_breakdown);
    if (entries.length > 1) {
      const profitable = entries
        .filter(([, v]) => v.pnl > 0 && v.total >= 20)
        .sort(([, a], [, b]) => b.win_rate - a.win_rate);
      const unprofitable = entries
        .filter(([, v]) => v.pnl < 0 && v.total >= 20);

      if (profitable.length > 0 && unprofitable.length > 0) {
        const bestCts = profitable.map(([k]) => parseFloat(k));
        const worstCts = unprofitable.map(([k]) => parseFloat(k));
        const totalLost = unprofitable.reduce((s, [, v]) => s + Math.abs(v.pnl), 0);
        recs.push({
          id: "filter-ct",
          title: `CT auf ${bestCts.join(", ")} beschraenken`,
          description: `CT ${worstCts.join(", ")} verlieren insgesamt ${fmt(totalLost, 0)} Punkte. Nur profitable CTs behalten.`,
          impact: totalLost > 100 ? "high" : "medium",
          color: "text-yellow-400",
          apply: (s) => {
            for (const es of s.exit_strategies ?? []) {
              if ("ct" in es) es.ct = bestCts;
              if ("long_ct" in es) es.long_ct = bestCts;
              if ("short_ct" in es) es.short_ct = bestCts;
            }
          },
        });
      }
    }
  }

  // 3. TP potential: widen TP if continuation is high and reversal is manageable
  if (d.tp_potential) {
    const tp = d.tp_potential;
    if (tp.continuation_rate >= 0.5 && tp.continuation_mfe.median > tp.reversal_depth.median * 1.5) {
      recs.push({
        id: "widen-tp",
        title: "TP grosszuegiger setzen",
        description: `${pct(tp.continuation_rate)} der Gewinner laufen median ${fmt(tp.continuation_mfe.median)} Punkte weiter (Reversal nur ${fmt(tp.reversal_depth.median)}). Breakeven-Trigger erhoehen.`,
        impact: tp.continuation_rate >= 0.6 ? "high" : "medium",
        color: "text-green-400",
        apply: (s) => {
          for (const es of s.exit_strategies ?? []) {
            if (es.params?.breakeven_trigger != null) {
              es.params.breakeven_trigger = Math.min((es.params.breakeven_trigger || 0.25) + 0.15, 0.6);
              es.params.breakeven_offset = Math.min((es.params.breakeven_offset || 0.15) + 0.1, 0.4);
            }
          }
        },
      });
    }
  }

  // 4. SL potential: only suggest if recovery is very high AND required MAE is reasonable
  if (d.sl_potential && d.mae_winners) {
    const sl = d.sl_potential;
    const winnerMaeP75 = d.mae_winners.p75 ?? d.mae_winners.median;
    const requiredMaeMedian = sl.required_mae?.median;

    if (sl.recovery_rate >= 0.4 && requiredMaeMedian && requiredMaeMedian < winnerMaeP75 * 3) {
      recs.push({
        id: "widen-sl",
        title: "SL verbreitern",
        description: `${pct(sl.recovery_rate)} der Verlierer haetten TP erreicht. Benoetigter MAE median ${fmt(requiredMaeMedian)} (Winner P75: ${fmt(winnerMaeP75)}). SL-Multiplikator erhoehen.`,
        impact: sl.recovery_rate >= 0.5 ? "medium" : "low",
        color: "text-yellow-400",
        apply: (s) => {
          for (const es of s.exit_strategies ?? []) {
            if (es.params?.sl_mult != null) {
              es.params.sl_mult = Math.round((es.params.sl_mult * 1.3) * 10) / 10;
            }
          }
        },
      });
    }
  }

  return recs;
});

const actionableExtraIds = computed(() =>
  new Set((props.extraRecommendations ?? []).filter((r) => r.apply).map((r) => r.id)),
);

const allRecommendations = computed<Recommendation[]>(() => {
  const extra: Recommendation[] = (props.extraRecommendations ?? []).map((r) => ({
    ...r,
    apply: r.apply ?? (() => {}),
  }));
  return [...extra, ...recommendations.value];
});

function isActionable(id: string): boolean {
  // Trade-analytics recs are always actionable; extra recs only if they have an apply
  return recommendations.value.some((r) => r.id === id) || actionableExtraIds.value.has(id);
}

function sourceForRec(id: string): "run-analysis" | "trade-analytics" {
  return (props.extraRecommendations ?? []).some((r) => r.id === id) ? "run-analysis" : "trade-analytics";
}

function toggleRecommendation(rec: Recommendation) {
  draft.addChange({
    id: rec.id,
    source: sourceForRec(rec.id),
    title: rec.title,
    description: rec.description,
    apply: rec.apply,
  });
}
</script>

<template>
  <div class="space-y-4">
    <!-- Recommendations -->
    <UCard v-if="allRecommendations.length">
      <template #header>
        <div class="flex items-center gap-2">
          <h3 class="text-sm font-semibold text-white">Verbesserungsvorschlaege</h3>
          <UBadge :color="(allRecommendations.some(r => r.impact === 'high') ? 'warning' : 'neutral') as any" variant="subtle" size="xs">
            {{ allRecommendations.length }}
          </UBadge>
        </div>
      </template>
      <div class="space-y-3">
        <div
          v-for="rec in allRecommendations"
          :key="rec.id"
          class="flex items-start justify-between gap-4 rounded-lg bg-gray-800/50 p-3"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span :class="['text-sm font-semibold', rec.color]">{{ rec.title }}</span>
              <UBadge :color="(impactBadge[rec.impact] ?? 'neutral') as any" variant="subtle" size="xs">
                {{ rec.impact }}
              </UBadge>
            </div>
            <p class="mt-1 text-xs text-gray-400">{{ rec.description }}</p>
          </div>
          <UButton
            v-if="strategyName && isActionable(rec.id)"
            :variant="draft.hasChange(rec.id) ? 'solid' : 'soft'"
            :color="draft.hasChange(rec.id) ? 'success' : 'primary'"
            @click="toggleRecommendation(rec)"
          >
            {{ draft.hasChange(rec.id) ? 'Hinzugefuegt' : 'Hinzufuegen' }}
          </UButton>
        </div>
      </div>
    </UCard>

    <!-- SL Potential + TP Potential side by side -->
    <div v-if="data" class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <!-- SL Potential -->
      <UCard>
        <template #header>
          <div class="flex items-center gap-2">
            <h3 class="text-sm font-semibold text-white">SL Potential</h3>
            <span class="text-xs text-gray-500">Lohnt sich ein weiterer SL?</span>
          </div>
        </template>
        <template v-if="data.sl_potential">
          <div class="space-y-3">
            <!-- Recovery rate -->
            <div class="flex items-center justify-between">
              <span class="text-sm text-gray-400">Recovery Rate</span>
              <div class="text-right">
                <span :class="['text-lg font-bold font-mono', slRecoveryColor]">
                  {{ pct(data.sl_potential.recovery_rate) }}
                </span>
                <p class="text-xs text-gray-500">
                  {{ data.sl_potential.would_reach_tp }}/{{ data.sl_potential.losers_analyzed }} Verlierer
                </p>
              </div>
            </div>
            <!-- Progress bar -->
            <div class="h-2 w-full overflow-hidden rounded-full bg-gray-700">
              <div
                class="h-full rounded-full bg-yellow-500/70"
                :style="{ width: `${Math.min(data.sl_potential.recovery_rate * 100, 100)}%` }"
              />
            </div>

            <template v-if="data.sl_potential.required_mae">
              <div class="mt-2 border-t border-gray-700 pt-2">
                <p class="mb-1 text-xs font-medium text-gray-400">Benoetigter MAE fuer TP</p>
                <div class="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  <div class="flex justify-between">
                    <span class="text-gray-500">Median</span>
                    <span class="font-mono text-white">{{ fmt(data.sl_potential.required_mae.median) }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-gray-500">Avg</span>
                    <span class="font-mono text-white">{{ fmt(data.sl_potential.required_mae.mean) }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-gray-500">P75</span>
                    <span class="font-mono text-white">{{ fmt(data.sl_potential.required_mae.p75) }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-gray-500">P90</span>
                    <span class="font-mono text-white">{{ fmt(data.sl_potential.required_mae.p90) }}</span>
                  </div>
                </div>
              </div>
              <div class="mt-2 border-t border-gray-700 pt-2">
                <p class="mb-1 text-xs font-medium text-gray-400">Bars bis TP</p>
                <div class="flex gap-4 text-sm">
                  <div>
                    <span class="text-gray-500">Median: </span>
                    <span class="font-mono text-white">{{ fmt(data.sl_potential.bars_to_tp?.median, 0) }}</span>
                  </div>
                  <div>
                    <span class="text-gray-500">Max: </span>
                    <span class="font-mono text-white">{{ data.sl_potential.bars_to_tp?.max }}</span>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </template>
        <div v-else class="py-4 text-center text-sm text-gray-500">
          Keine Daten verfuegbar
        </div>
      </UCard>

      <!-- TP Potential -->
      <UCard>
        <template #header>
          <div class="flex items-center gap-2">
            <h3 class="text-sm font-semibold text-white">TP Potential</h3>
            <span class="text-xs text-gray-500">Lohnt sich ein weiterer TP?</span>
          </div>
        </template>
        <template v-if="data.tp_potential">
          <div class="space-y-3">
            <!-- Continuation rate -->
            <div class="flex items-center justify-between">
              <span class="text-sm text-gray-400">Continuation Rate</span>
              <div class="text-right">
                <span :class="['text-lg font-bold font-mono', tpContinuationColor]">
                  {{ pct(data.tp_potential.continuation_rate) }}
                </span>
                <p class="text-xs text-gray-500">
                  {{ data.tp_potential.with_significant_continuation }}/{{ data.tp_potential.winners_analyzed }} Gewinner
                </p>
              </div>
            </div>
            <!-- Progress bar -->
            <div class="h-2 w-full overflow-hidden rounded-full bg-gray-700">
              <div
                class="h-full rounded-full bg-green-500/70"
                :style="{ width: `${Math.min(data.tp_potential.continuation_rate * 100, 100)}%` }"
              />
            </div>

            <div class="mt-2 border-t border-gray-700 pt-2">
              <p class="mb-1 text-xs font-medium text-gray-400">Weiterlauf nach TP</p>
              <div class="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <div class="flex justify-between">
                  <span class="text-gray-500">Median</span>
                  <span class="font-mono text-white">{{ fmt(data.tp_potential.continuation_mfe.median) }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-gray-500">Avg</span>
                  <span class="font-mono text-white">{{ fmt(data.tp_potential.continuation_mfe.mean) }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-gray-500">P75</span>
                  <span class="font-mono text-white">{{ fmt(data.tp_potential.continuation_mfe.p75) }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-gray-500">P90</span>
                  <span class="font-mono text-white">{{ fmt(data.tp_potential.continuation_mfe.p90) }}</span>
                </div>
              </div>
            </div>
            <div class="mt-2 border-t border-gray-700 pt-2">
              <p class="mb-1 text-xs font-medium text-gray-400">Reversal nach TP</p>
              <div class="flex gap-4 text-sm">
                <div>
                  <span class="text-gray-500">Median: </span>
                  <span class="font-mono text-red-400">{{ fmt(data.tp_potential.reversal_depth.median) }}</span>
                </div>
                <div>
                  <span class="text-gray-500">Avg: </span>
                  <span class="font-mono text-red-400">{{ fmt(data.tp_potential.reversal_depth.mean) }}</span>
                </div>
              </div>
            </div>
          </div>
        </template>
        <div v-else class="py-4 text-center text-sm text-gray-500">
          Keine Daten verfuegbar
        </div>
      </UCard>
    </div>

    <!-- MAE/MFE Comparison: Winners vs Losers -->
    <div v-if="data" class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <UCard>
        <template #header>
          <h3 class="text-sm font-semibold text-white">MAE: Winners vs Losers</h3>
        </template>
        <p class="mb-2 text-xs text-gray-500">Maximum Adverse Excursion (wie weit gegen den Trade)</p>
        <table v-if="maeComparison.length" class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-700 text-gray-400">
              <th class="px-2 py-1 text-left text-xs">Stat</th>
              <th class="px-2 py-1 text-right text-xs text-green-500">Winners ({{ data.n_winners }})</th>
              <th class="px-2 py-1 text-right text-xs text-red-500">Losers ({{ data.n_losers }})</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in maeComparison" :key="row.label" class="border-b border-gray-800">
              <td class="px-2 py-1 text-gray-400">{{ row.label }}</td>
              <td class="px-2 py-1 text-right font-mono text-white">{{ row.winners }}</td>
              <td class="px-2 py-1 text-right font-mono text-white">{{ row.losers }}</td>
            </tr>
          </tbody>
        </table>
        <div v-else class="py-4 text-center text-sm text-gray-500">Keine MAE-Daten</div>
      </UCard>

      <UCard>
        <template #header>
          <h3 class="text-sm font-semibold text-white">MFE: Winners vs Losers</h3>
        </template>
        <p class="mb-2 text-xs text-gray-500">Maximum Favorable Excursion (wie weit fuer den Trade)</p>
        <div class="space-y-3">
          <div v-if="data.mfe_winners">
            <p class="text-xs font-medium text-green-500">Winners</p>
            <div class="mt-1 grid grid-cols-3 gap-2 text-sm">
              <div class="text-center">
                <p class="text-gray-500">Avg</p>
                <p class="font-mono text-white">{{ fmt(data.mfe_winners.mean) }}</p>
              </div>
              <div class="text-center">
                <p class="text-gray-500">Median</p>
                <p class="font-mono text-white">{{ fmt(data.mfe_winners.median) }}</p>
              </div>
              <div class="text-center">
                <p class="text-gray-500">Max</p>
                <p class="font-mono text-white">{{ fmt(data.mfe_winners.max) }}</p>
              </div>
            </div>
          </div>
          <div v-if="data.mfe_losers" class="border-t border-gray-700 pt-2">
            <p class="text-xs font-medium text-red-500">Losers</p>
            <div class="mt-1 grid grid-cols-3 gap-2 text-sm">
              <div class="text-center">
                <p class="text-gray-500">Avg</p>
                <p class="font-mono text-white">{{ fmt(data.mfe_losers.mean) }}</p>
              </div>
              <div class="text-center">
                <p class="text-gray-500">Median</p>
                <p class="font-mono text-white">{{ fmt(data.mfe_losers.median) }}</p>
              </div>
              <div class="text-center">
                <p class="text-gray-500">Max</p>
                <p class="font-mono text-white">{{ fmt(data.mfe_losers.max) }}</p>
              </div>
            </div>
          </div>
        </div>
      </UCard>
    </div>

    <!-- Direction breakdown -->
    <UCard v-if="data?.long_stats || data?.short_stats">
      <template #header>
        <h3 class="text-sm font-semibold text-white">Richtungsanalyse (MAE/MFE)</h3>
      </template>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-700 text-gray-400">
              <th class="px-3 py-1 text-left text-xs">Metrik</th>
              <th v-if="data.long_stats" class="px-3 py-1 text-right text-xs text-green-500">Long</th>
              <th v-if="data.short_stats" class="px-3 py-1 text-right text-xs text-red-500">Short</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-gray-800">
              <td class="px-3 py-1 text-gray-400">Trades</td>
              <td v-if="data.long_stats" class="px-3 py-1 text-right font-mono text-white">{{ data.long_stats.total }}</td>
              <td v-if="data.short_stats" class="px-3 py-1 text-right font-mono text-white">{{ data.short_stats.total }}</td>
            </tr>
            <tr class="border-b border-gray-800">
              <td class="px-3 py-1 text-gray-400">Win Rate</td>
              <td v-if="data.long_stats" class="px-3 py-1 text-right font-mono text-white">{{ pct(data.long_stats.win_rate) }}</td>
              <td v-if="data.short_stats" class="px-3 py-1 text-right font-mono text-white">{{ pct(data.short_stats.win_rate) }}</td>
            </tr>
            <tr class="border-b border-gray-800">
              <td class="px-3 py-1 text-gray-400">PnL</td>
              <td v-if="data.long_stats" :class="['px-3 py-1 text-right font-mono', pnlColor(data.long_stats.pnl)]">{{ fmt(data.long_stats.pnl) }}</td>
              <td v-if="data.short_stats" :class="['px-3 py-1 text-right font-mono', pnlColor(data.short_stats.pnl)]">{{ fmt(data.short_stats.pnl) }}</td>
            </tr>
            <tr class="border-b border-gray-800">
              <td class="px-3 py-1 text-gray-400">MAE Median</td>
              <td v-if="data.long_stats" class="px-3 py-1 text-right font-mono text-white">{{ fmt(data.long_stats.mae?.median) }}</td>
              <td v-if="data.short_stats" class="px-3 py-1 text-right font-mono text-white">{{ fmt(data.short_stats.mae?.median) }}</td>
            </tr>
            <tr class="border-b border-gray-800">
              <td class="px-3 py-1 text-gray-400">MFE Median</td>
              <td v-if="data.long_stats" class="px-3 py-1 text-right font-mono text-white">{{ fmt(data.long_stats.mfe?.median) }}</td>
              <td v-if="data.short_stats" class="px-3 py-1 text-right font-mono text-white">{{ fmt(data.short_stats.mfe?.median) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </UCard>
  </div>
</template>
