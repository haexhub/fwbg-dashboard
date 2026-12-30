<script setup lang="ts">
import type { CompareRun } from "~/composables/useRunCompare";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  runs: CompareRun[];
  colors: string[];
}>();

const chartRef = ref<HTMLElement | null>(null);
const { setOption } = useEChart(chartRef);

// Metric selector for per-asset overlay
const selectedSymbol = ref("__combined__");

const availableSymbols = computed(() => {
  const symbols = new Set<string>();
  for (const run of props.runs) {
    for (const [sym, asset] of Object.entries(run.assets)) {
      if (asset.tr_trace?.length) symbols.add(sym);
    }
  }
  return ["__combined__", ...Array.from(symbols).sort()];
});

const symbolOptions = computed(() =>
  availableSymbols.value.map((s) => ({
    label: s === "__combined__" ? "Alle Assets (kombiniert)" : s,
    value: s,
  })),
);

function buildEquity(trace: number[]): number[] {
  const equity = [100];
  const risk = 0.01; // 1% risk per trade
  for (const pnl of trace) {
    const prev = equity[equity.length - 1]!;
    equity.push(prev * (1 + pnl * risk));
  }
  return equity;
}

function getCombinedTrace(run: CompareRun): number[] {
  // Interleave all asset traces (simple concat sorted by symbol)
  const traces: number[] = [];
  for (const sym of Object.keys(run.assets).sort()) {
    const trace = run.assets[sym]?.tr_trace;
    if (trace?.length) traces.push(...trace);
  }
  return traces;
}

watch(
  [() => props.runs, selectedSymbol],
  () => {
    const series: EChartsOption["series"] = [];
    let maxLen = 0;

    for (let i = 0; i < props.runs.length; i++) {
      const run = props.runs[i]!;
      let trace: number[];

      if (selectedSymbol.value === "__combined__") {
        trace = getCombinedTrace(run);
      } else {
        trace = run.assets[selectedSymbol.value]?.tr_trace ?? [];
      }

      if (!trace.length) continue;

      const equity = buildEquity(trace);
      maxLen = Math.max(maxLen, equity.length);

      const runId = run.run_id;
      const parts = runId.split("_");
      const label = parts.length >= 2 ? parts[1] : runId.slice(-6);

      series.push({
        name: label,
        type: "line",
        data: equity,
        smooth: 0.3,
        symbol: "none",
        lineStyle: { color: props.colors[i], width: 2 },
        itemStyle: { color: props.colors[i] },
      });
    }

    const option: EChartsOption = {
      backgroundColor: "transparent",
      tooltip: {
        trigger: "axis",
        backgroundColor: "#1f2937",
        borderColor: "#374151",
        textStyle: { color: "#e5e7eb", fontSize: 12 },
        formatter: (params: unknown) => {
          const items = params as Array<{ seriesName: string; value: number; color: string }>;
          const lines = items.map(
            (p) =>
              `<span style="color:${p.color}">●</span> ${p.seriesName}: <b>${p.value.toFixed(2)}</b>`,
          );
          return `Trade ${(items[0] as unknown as { dataIndex: number })?.dataIndex}<br/>${lines.join("<br/>")}`;
        },
      },
      legend: {
        show: true,
        bottom: 0,
        textStyle: { color: "#9ca3af" },
      },
      grid: { left: 60, right: 20, top: 20, bottom: 40 },
      xAxis: {
        type: "category",
        data: Array.from({ length: maxLen }, (_, i) => i),
        axisLabel: { show: false },
        axisLine: { lineStyle: { color: "#374151" } },
      },
      yAxis: {
        type: "log",
        axisLabel: {
          color: "#9ca3af",
          formatter: (v: number) => v.toFixed(0),
        },
        splitLine: { lineStyle: { color: "#1f2937" } },
      },
      series,
    };

    setOption(option);
  },
  { immediate: true },
);
</script>

<template>
  <div class="space-y-3">
    <USelect
      v-model="selectedSymbol"
      :items="symbolOptions"
      value-key="value"
      size="sm"
      class="w-64"
    />
    <div ref="chartRef" class="h-96 w-full" />
    <p v-if="!runs.some((r) => Object.values(r.assets).some((a) => a.tr_trace?.length))" class="text-center text-gray-500 text-sm">
      Keine Trade-Daten verfügbar für Equity-Overlay.
    </p>
  </div>
</template>
