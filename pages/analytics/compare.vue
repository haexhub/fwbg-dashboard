<script setup lang="ts">
import type { CompareRun } from "~/composables/useRunCompare";

const route = useRoute();
const runIds = computed(() => {
  const raw = route.query.runs;
  if (!raw) return [];
  return String(raw).split(",").filter(Boolean);
});

const { data, loading, error } = useRunCompare(runIds);

// Color palette for runs
const RUN_COLORS = [
  "#60a5fa", // blue
  "#f97316", // orange
  "#34d399", // emerald
  "#a78bfa", // violet
  "#fb7185", // rose
  "#facc15", // yellow
  "#2dd4bf", // teal
  "#e879f9", // fuchsia
];

function runColor(index: number): string {
  return RUN_COLORS[index % RUN_COLORS.length]!;
}

function shortId(runId: string): string {
  // "20260305_231939_2b4591" → "231939"
  const parts = runId.split("_");
  return parts.length >= 2 ? (parts[1] || runId.slice(-6)) : runId.slice(-6);
}

function getAggValue(run: CompareRun, key: string): number | undefined {
  return (run.aggregate as Record<string, number> | undefined)?.[key];
}

function formatDate(ts?: string): string {
  if (!ts) return "-";
  return new Date(ts).toLocaleString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPct(val?: number): string {
  if (val == null) return "-";
  return `${(val * 100).toFixed(1)}%`;
}

function formatNum(val?: number, decimals = 1): string {
  if (val == null) return "-";
  return val.toFixed(decimals);
}

// Metric definitions for the comparison table
const metricRows = [
  { key: "total_pnl", label: "Total PnL", format: (v: number) => formatNum(v, 1), better: "higher" },
  { key: "avg_win_rate", label: "Avg Win Rate", format: (v: number) => formatPct(v), better: "higher" },
  { key: "avg_sharpe", label: "Avg Sharpe", format: (v: number) => formatNum(v, 2), better: "higher" },
  { key: "avg_calmar", label: "Avg Calmar", format: (v: number) => formatNum(v, 2), better: "higher" },
  { key: "avg_profit_factor", label: "Avg Profit Factor", format: (v: number) => formatNum(v, 2), better: "higher" },
  { key: "total_trades", label: "Total Trades", format: (v: number) => String(Math.round(v)), better: "neutral" },
  { key: "asset_count", label: "Assets", format: (v: number) => String(Math.round(v)), better: "neutral" },
  { key: "profitable_count", label: "Profitable Assets", format: (v: number) => String(Math.round(v)), better: "higher" },
] as const;

function bestRunIndex(key: string, better: string): number {
  if (!data.value || better === "neutral") return -1;
  const runs = data.value.runs;
  let bestIdx = -1;
  let bestVal = better === "higher" ? -Infinity : Infinity;
  for (let i = 0; i < runs.length; i++) {
    const val = getAggValue(runs[i]!, key);
    if (val == null) continue;
    if ((better === "higher" && val > bestVal) || (better === "lower" && val < bestVal)) {
      bestVal = val;
      bestIdx = i;
    }
  }
  return bestIdx;
}

// Active section tab
const activeTab = ref("overview");
const tabs = [
  { label: "Übersicht", value: "overview" },
  { label: "Equity Overlay", value: "equity" },
  { label: "Asset Heatmap", value: "heatmap" },
  { label: "Parameter Diff", value: "diff" },
];
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <UButton
          icon="i-heroicons-arrow-left"
          variant="ghost"
          size="sm"
          to="/runs"
        />
        <h2 class="text-xl font-semibold text-white">
          Run Vergleich
          <span class="text-gray-400 text-base font-normal ml-2">
            {{ runIds.length }} Runs
          </span>
        </h2>
      </div>
    </div>

    <!-- Loading / Error -->
    <div v-if="loading" class="py-12 text-center text-gray-400">
      Lade Vergleichsdaten...
    </div>
    <div v-else-if="error" class="py-12 text-center text-red-400">
      {{ error }}
    </div>
    <div v-else-if="!data || data.runs.length < 2" class="py-12 text-center text-gray-400">
      Mindestens 2 Runs nötig.
    </div>

    <template v-else>
      <!-- Run Legend -->
      <div class="flex flex-wrap gap-3">
        <div
          v-for="(run, i) in data.runs"
          :key="run.run_id"
          class="flex items-center gap-2 rounded-lg bg-gray-800/50 px-3 py-1.5 text-sm"
        >
          <span
            class="h-3 w-3 rounded-full shrink-0"
            :style="{ backgroundColor: runColor(i) }"
          />
          <NuxtLink
            :to="`/runs/${run.run_id}`"
            class="font-mono text-white hover:text-blue-400 transition-colors"
          >
            {{ shortId(run.run_id) }}
          </NuxtLink>
          <span class="text-gray-400">{{ run.strategy_name ?? "-" }}</span>
          <span class="text-gray-500">{{ formatDate(run.timestamp) }}</span>
        </div>
      </div>

      <!-- Tabs -->
      <div class="flex gap-1 border-b border-gray-700">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          class="px-4 py-2 text-sm transition-colors"
          :class="activeTab === tab.value
            ? 'text-white border-b-2 border-blue-500'
            : 'text-gray-400 hover:text-gray-200'"
          @click="activeTab = tab.value"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Overview: Metrics Table -->
      <UCard v-if="activeTab === 'overview'">
        <template #header>
          <h3 class="text-base font-semibold text-white">Aggregate Metriken</h3>
        </template>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="border-b border-gray-700">
                <th class="text-left py-2 px-3 text-gray-400 font-medium">Metrik</th>
                <th
                  v-for="(run, i) in data.runs"
                  :key="run.run_id"
                  class="text-right py-2 px-3 font-medium font-mono"
                  :style="{ color: runColor(i) }"
                >
                  {{ shortId(run.run_id) }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="metric in metricRows"
                :key="metric.key"
                class="border-b border-gray-800 hover:bg-gray-800/30"
              >
                <td class="py-2 px-3 text-gray-300">{{ metric.label }}</td>
                <td
                  v-for="(run, i) in data.runs"
                  :key="run.run_id"
                  class="text-right py-2 px-3 font-mono"
                  :class="{
                    'text-green-400 font-semibold': bestRunIndex(metric.key, metric.better) === i,
                    'text-gray-300': bestRunIndex(metric.key, metric.better) !== i,
                  }"
                >
                  {{ metric.format(getAggValue(run, metric.key) ?? 0) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </UCard>

      <!-- Equity Overlay -->
      <UCard v-if="activeTab === 'equity'">
        <template #header>
          <h3 class="text-base font-semibold text-white">Equity Overlay</h3>
        </template>
        <AnalyticsEquityOverlay :runs="data.runs" :colors="data.runs.map((_, i) => runColor(i))" />
      </UCard>

      <!-- Asset Heatmap -->
      <UCard v-if="activeTab === 'heatmap'">
        <template #header>
          <h3 class="text-base font-semibold text-white">Asset × Run Heatmap</h3>
        </template>
        <AnalyticsAssetHeatmap
          :runs="data.runs"
          :all-symbols="data.all_symbols"
          :colors="data.runs.map((_, i) => runColor(i))"
        />
      </UCard>

      <!-- Parameter Diff -->
      <UCard v-if="activeTab === 'diff'">
        <template #header>
          <h3 class="text-base font-semibold text-white">Parameter Diff</h3>
        </template>
        <AnalyticsParamDiff
          :runs="data.runs"
          :colors="data.runs.map((_, i) => runColor(i))"
        />
      </UCard>
    </template>
  </div>
</template>
