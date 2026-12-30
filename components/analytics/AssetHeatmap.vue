<script setup lang="ts">
import type { CompareRun } from "~/composables/useRunCompare";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  runs: CompareRun[];
  allSymbols: string[];
  colors: string[];
}>();

const chartRef = ref<HTMLElement | null>(null);
const { setOption } = useEChart(chartRef);

type MetricKey = "pnl" | "win_rate" | "sharpe" | "profit_factor";

const metricKey = ref<MetricKey>("pnl");
const metricOptions: { label: string; value: MetricKey }[] = [
  { label: "PnL", value: "pnl" },
  { label: "Win Rate", value: "win_rate" },
  { label: "Sharpe", value: "sharpe" },
  { label: "Profit Factor", value: "profit_factor" },
];

function shortId(runId: string): string {
  const parts = runId.split("_");
  return parts.length >= 2 ? parts[1] ?? runId.slice(-6) : runId.slice(-6);
}

watch(
  [() => props.runs, () => props.allSymbols, metricKey],
  () => {
    const symbols = props.allSymbols;
    const runLabels = props.runs.map((r) => shortId(r.run_id));
    const key = metricKey.value;

    // Build heatmap data: [runIndex, symbolIndex, value]
    const heatData: [number, number, number | null][] = [];
    let minVal = Infinity;
    let maxVal = -Infinity;

    for (let ri = 0; ri < props.runs.length; ri++) {
      for (let si = 0; si < symbols.length; si++) {
        const asset = props.runs[ri]?.assets[symbols[si]!];
        const val = asset?.metrics?.[key as keyof typeof asset.metrics] as number | undefined;
        heatData.push([ri, si, val ?? null]);
        if (val != null) {
          minVal = Math.min(minVal, val);
          maxVal = Math.max(maxVal, val);
        }
      }
    }

    // For win_rate, center around 0.5
    let vmMin = minVal === Infinity ? 0 : minVal;
    let vmMax = maxVal === -Infinity ? 1 : maxVal;
    const inRange = { color: ["#991b1b", "#1f2937", "#166534"] };

    if (key === "win_rate") {
      vmMin = Math.min(vmMin, 0.3);
      vmMax = Math.max(vmMax, 0.7);
    } else if (key === "pnl") {
      const absMax = Math.max(Math.abs(vmMin), Math.abs(vmMax));
      vmMin = -absMax;
      vmMax = absMax;
    } else if (key === "sharpe" || key === "profit_factor") {
      vmMin = Math.min(vmMin, 0);
    }

    const option: EChartsOption = {
      backgroundColor: "transparent",
      tooltip: {
        formatter: (params: unknown) => {
          const p = params as { value: [number, number, number | null] };
          const [ri, si, val] = p.value;
          const runLabel = runLabels[ri];
          const sym = symbols[si];
          if (val == null) return `${sym} × ${runLabel}: n/a`;
          const formatted =
            key === "win_rate"
              ? `${(val * 100).toFixed(1)}%`
              : val.toFixed(key === "pnl" ? 1 : 2);
          return `${sym} × ${runLabel}: <b>${formatted}</b>`;
        },
      },
      grid: { left: 100, right: 80, top: 10, bottom: 40 },
      xAxis: {
        type: "category",
        data: runLabels,
        axisLabel: { color: "#9ca3af", fontSize: 11 },
        splitArea: { show: true, areaStyle: { color: ["transparent", "rgba(255,255,255,0.02)"] } },
      },
      yAxis: {
        type: "category",
        data: symbols,
        axisLabel: { color: "#d1d5db", fontSize: 11 },
      },
      visualMap: {
        min: vmMin,
        max: vmMax,
        calculable: true,
        orient: "vertical",
        right: 0,
        top: "center",
        inRange,
        textStyle: { color: "#9ca3af" },
      },
      series: [
        {
          type: "heatmap",
          data: heatData.filter((d) => d[2] != null),
          label: {
            show: true,
            color: "#e5e7eb",
            fontSize: 11,
            formatter: (params: unknown) => {
              const val = (params as { value: [number, number, number] }).value[2];
              if (key === "win_rate") return `${(val * 100).toFixed(0)}%`;
              return val.toFixed(key === "pnl" ? 0 : 1);
            },
          },
          emphasis: {
            itemStyle: { borderColor: "#fff", borderWidth: 2 },
          },
        },
      ],
    };

    setOption(option);
  },
  { immediate: true },
);

const chartHeight = computed(() => Math.max(300, props.allSymbols.length * 40 + 80));
</script>

<template>
  <div class="space-y-3">
    <USelect
      v-model="metricKey"
      :items="metricOptions"
      value-key="value"
      size="sm"
      class="w-48"
    />
    <div ref="chartRef" class="w-full" :style="{ height: `${chartHeight}px` }" />
  </div>
</template>
