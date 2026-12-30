<script setup lang="ts">
import type { CompareRun } from "~/composables/useRunCompare";

const props = defineProps<{
  runs: CompareRun[];
  colors: string[];
}>();

function shortId(runId: string): string {
  const parts = runId.split("_");
  return parts.length >= 2 ? parts[1] ?? runId.slice(-6) : runId.slice(-6);
}

// Sections to compare
type DiffSection = {
  label: string;
  rows: { key: string; label: string; values: string[] }[];
};

const sections = computed<DiffSection[]>(() => {
  const runs = props.runs;
  if (!runs.length) return [];

  const result: DiffSection[] = [];

  // 1. Strategy metadata
  const metaKeys = [
    { key: "name", label: "Name" },
    { key: "description", label: "Beschreibung" },
    { key: "hypothesis", label: "Hypothese" },
    { key: "datasource", label: "Datasource" },
    { key: "timeframe", label: "Timeframe" },
  ];

  result.push({
    label: "Strategie",
    rows: metaKeys.map((mk) => ({
      key: mk.key,
      label: mk.label,
      values: runs.map((r) => String(r.strategy?.[mk.key] ?? "-")),
    })),
  });

  // 2. Model config
  const modelKeys = [
    { key: "type", label: "Typ" },
    { key: "architecture", label: "Architektur" },
  ];

  result.push({
    label: "Modell",
    rows: modelKeys.map((mk) => ({
      key: mk.key,
      label: mk.label,
      values: runs.map((r) => {
        const model = r.strategy?.model as Record<string, unknown> | undefined;
        return String(model?.[mk.key] ?? "-");
      }),
    })),
  });

  // 3. Exit strategies
  result.push({
    label: "Exit Strategies",
    rows: [
      {
        key: "exit_strategies",
        label: "Konfiguration",
        values: runs.map((r) => {
          const exits = r.strategy?.exit_strategies;
          if (!exits || !Array.isArray(exits)) return "-";
          return exits
            .map((e: Record<string, unknown>) => {
              const name = e.name || "?";
              const params = e.params
                ? Object.entries(e.params as Record<string, unknown>)
                    .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
                    .join(", ")
                : "";
              return `${name}(${params})`;
            })
            .join("; ");
        }),
      },
    ],
  });

  // 4. Pipeline indicators
  result.push({
    label: "Pipeline (Indicators)",
    rows: [
      {
        key: "indicators",
        label: "Indikatoren",
        values: runs.map((r) => {
          const pipeline = r.strategy?.pipeline as Record<string, unknown[]> | undefined;
          const indicators = pipeline?.indicators;
          if (!indicators || !Array.isArray(indicators)) return "-";
          return indicators
            .map((ind) => (ind as Record<string, unknown>).name)
            .join(", ");
        }),
      },
    ],
  });

  // 5. Per-asset best_config (first common symbol)
  const commonSymbols = runs[0]
    ? Object.keys(runs[0].assets).filter((sym) =>
        runs.every((r) => r.assets[sym]?.best_config),
      )
    : [];

  if (commonSymbols.length) {
    for (const sym of commonSymbols) {
      const allKeys = new Set<string>();
      for (const r of runs) {
        const cfg = r.assets[sym]?.best_config;
        if (cfg) Object.keys(cfg).forEach((k) => allKeys.add(k));
      }

      const paramRows = [...allKeys]
        .filter((k) => k !== "features" && k !== "model_hyperparameters")
        .sort()
        .map((k) => ({
          key: k,
          label: k,
          values: runs.map((r) => {
            const val = r.assets[sym]?.best_config?.[k];
            if (val == null) return "-";
            return String(val);
          }),
        }));

      if (paramRows.length) {
        result.push({ label: `Best Config (${sym})`, rows: paramRows });
      }

      // Features diff
      const featureRows = runs.map((r) => {
        const features = r.assets[sym]?.best_config?.features;
        if (!features || !Array.isArray(features)) return new Set<string>();
        return new Set(features as string[]);
      });

      const allFeatures = new Set<string>();
      featureRows.forEach((s) => s.forEach((f) => allFeatures.add(f)));

      if (allFeatures.size) {
        result.push({
          label: `Features (${sym})`,
          rows: [...allFeatures].sort().map((f) => ({
            key: f,
            label: f,
            values: featureRows.map((s) => (s.has(f) ? "✓" : "—")),
          })),
        });
      }
    }
  }

  return result;
});

function isDifferent(values: string[]): boolean {
  return new Set(values).size > 1;
}
</script>

<template>
  <div class="space-y-6">
    <div v-for="section in sections" :key="section.label">
      <h4 class="text-sm font-semibold text-gray-300 mb-2">{{ section.label }}</h4>
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-gray-700">
            <th class="text-left py-1.5 px-3 text-gray-500 font-medium w-48">Parameter</th>
            <th
              v-for="(run, i) in runs"
              :key="run.run_id"
              class="text-left py-1.5 px-3 font-mono font-medium"
              :style="{ color: colors[i] }"
            >
              {{ shortId(run.run_id) }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in section.rows"
            :key="row.key"
            class="border-b border-gray-800/50"
            :class="{ 'bg-yellow-900/10': isDifferent(row.values) }"
          >
            <td class="py-1.5 px-3 text-gray-400 truncate max-w-48" :title="row.label">
              {{ row.label }}
            </td>
            <td
              v-for="(val, i) in row.values"
              :key="i"
              class="py-1.5 px-3 font-mono text-gray-300 truncate max-w-64"
              :title="val"
              :class="{ 'text-yellow-300': isDifferent(row.values) && val !== row.values[0] }"
            >
              {{ val }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <p v-if="!sections.length" class="text-center text-gray-500 text-sm">
      Keine Strategy-Daten für Vergleich verfügbar.
    </p>
  </div>
</template>
