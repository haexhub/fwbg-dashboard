<script setup lang="ts">
import { useStrategyDraftStore } from "~/stores/strategyDraft";

interface FeatureResult {
  feature: string;
  indicator?: string;
  effect_size: number;
  abs_effect_size: number;
  p_value: number;
  significant: boolean;
  auc: number;
  win_mean: number;
  loss_mean: number;
  win_std: number;
  loss_std: number;
  n_valid: number;
}

interface DirectionFeature {
  feature: string;
  indicator?: string;
  effect_size: number;
  abs_effect_size: number;
  p_value: number;
  significant: boolean;
  win_mean: number;
  loss_mean: number;
}

interface CombinationResult {
  feature_a: string;
  feature_b: string;
  indicator_a: string;
  indicator_b: string;
  op_a: string;
  op_b: string;
  threshold_a: number;
  threshold_b: number;
  wr_a: number;
  wr_b: number;
  wr_combined: number;
  base_wr: number;
  synergy: number;
  lift: number;
  n_trades: number;
  n_wins: number;
  p_value: number;
  significant: boolean;
}

interface DiscoveryData {
  strategy_name: string;
  total_trades: number;
  wins: number;
  losses: number;
  total_features: number;
  analyzed_features: number;
  indicators_computed: string[];
  results: FeatureResult[];
  direction: {
    long: DirectionFeature[];
    short: DirectionFeature[];
  };
  combinations: {
    long: CombinationResult[];
    short: CombinationResult[];
  };
}


const props = defineProps<{
  runId: string;
  symbol: string;
  strategyName?: string;
}>();

const loading = ref(false);
const error = ref<string | null>(null);
const data = ref<DiscoveryData | null>(null);
const activeTab = ref("all");
const showOnlySignificant = ref(false);
const forceRefresh = ref(false);

// SSE streaming state
const progressStep = ref(0);
const progressTotal = ref(0);
const progressIndicator = ref("");
const completedIndicators = ref<string[]>([]);
const initInfo = ref<{ total_trades: number; wins: number; losses: number; bars: number } | null>(null);

const draft = useStrategyDraftStore();

const toast = useToast();

let eventSource: EventSource | null = null;

function cleanupStream() {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
}

function runDiscovery() {
  cleanupStream();
  loading.value = true;
  error.value = null;
  data.value = null;
  progressStep.value = 0;
  progressTotal.value = 0;
  progressIndicator.value = "";
  completedIndicators.value = [];
  initInfo.value = null;

  const url = forceRefresh.value
    ? `/api/runs/${props.runId}/discovery/${props.symbol}?force=true`
    : `/api/runs/${props.runId}/discovery/${props.symbol}`;
  const es = new EventSource(url);
  eventSource = es;

  es.addEventListener("init", (e) => {
    const d = JSON.parse(e.data);
    initInfo.value = d;
    progressTotal.value = d.total_indicators;
  });

  es.addEventListener("progress", (e) => {
    const d = JSON.parse(e.data);
    progressStep.value = d.step;
    progressTotal.value = d.total;
    progressIndicator.value = d.indicator;
  });

  es.addEventListener("indicator_done", (e) => {
    const d = JSON.parse(e.data);
    completedIndicators.value.push(d.indicator);
    progressStep.value = d.step;
    progressTotal.value = d.total;
    progressIndicator.value = d.indicator;
  });

  es.addEventListener("indicator_skip", (e) => {
    const d = JSON.parse(e.data);
    progressStep.value = d.step;
    progressTotal.value = d.total;
  });

  es.addEventListener("done", (e) => {
    const d = JSON.parse(e.data);
    data.value = d;
    loading.value = false;
    cleanupStream();
  });

  es.addEventListener("error", (e) => {
    if (e instanceof MessageEvent) {
      const d = JSON.parse(e.data);
      error.value = d.message || "Discovery fehlgeschlagen";
    } else {
      error.value = "Verbindung zum Server verloren";
    }
    loading.value = false;
    cleanupStream();
  });

  es.onerror = () => {
    if (loading.value && !data.value) {
      error.value = "Verbindung zum Server verloren";
      loading.value = false;
    }
    cleanupStream();
  };
}

onUnmounted(cleanupStream);

const progressPct = computed(() => {
  if (!progressTotal.value) return 0;
  return Math.round((progressStep.value / progressTotal.value) * 100);
});

function fmt(v: number, decimals = 4): string {
  return v.toFixed(decimals);
}

function effectLabel(d: number): string {
  const a = Math.abs(d);
  if (a >= 0.8) return "Stark";
  if (a >= 0.5) return "Mittel";
  if (a >= 0.2) return "Schwach";
  return "Minimal";
}

function effectColor(d: number): string {
  const a = Math.abs(d);
  if (a >= 0.8) return "text-green-400";
  if (a >= 0.5) return "text-yellow-400";
  if (a >= 0.2) return "text-orange-400";
  return "text-gray-500";
}

function aucColor(auc: number): string {
  const dev = Math.abs(auc - 0.5);
  if (dev >= 0.15) return "text-green-400";
  if (dev >= 0.1) return "text-yellow-400";
  return "text-gray-400";
}

const filteredResults = computed(() => {
  if (!data.value) return [];
  const results = data.value.results;
  if (showOnlySignificant.value) {
    return results.filter((r) => r.significant);
  }
  return results;
});

const filteredDirectionResults = computed(() => {
  if (!data.value) return [];
  const dir = activeTab.value === "long" ? data.value.direction.long : data.value.direction.short;
  if (showOnlySignificant.value) {
    return dir.filter((r) => r.significant);
  }
  return dir;
});

const significantCount = computed(() => {
  if (!data.value) return 0;
  return data.value.results.filter((r) => r.significant).length;
});

const comboCount = computed(() => {
  if (!data.value?.combinations) return 0;
  return (data.value.combinations.long?.length ?? 0)
    + (data.value.combinations.short?.length ?? 0);
});

const tabItems = computed(() => {
  const items = [
    { label: "Gesamt", value: "all" },
    { label: "Long", value: "long" },
    { label: "Short", value: "short" },
  ];
  if (comboCount.value > 0) {
    items.push({ label: `Kombinationen (${comboCount.value})`, value: "combos" });
  }
  return items;
});

const filteredCombinations = computed(() => {
  if (!data.value?.combinations) return { long: [] as CombinationResult[], short: [] as CombinationResult[] };
  const combos = data.value.combinations;
  if (showOnlySignificant.value) {
    return {
      long: (combos.long ?? []).filter((c) => c.significant),
      short: (combos.short ?? []).filter((c) => c.significant),
    };
  }
  return { long: combos.long ?? [], short: combos.short ?? [] };
});

const resolvedStrategyName = computed(() => {
  return props.strategyName || data.value?.strategy_name || "";
});

// --- Add indicator to draft ---

/** Collect unique indicator names from a feature or combination. */
function getIndicatorNames(feature: FeatureResult | DirectionFeature | CombinationResult): string[] {
  const names = new Set<string>();
  if ("indicator_a" in feature) {
    if (feature.indicator_a) names.add(feature.indicator_a);
    if (feature.indicator_b) names.add(feature.indicator_b);
  } else if ((feature as FeatureResult).indicator) {
    names.add((feature as FeatureResult).indicator!);
  }
  return [...names];
}

function toggleIndicator(indicatorNames: string[]) {
  if (!indicatorNames.length) return;

  const id = `discovery-ind-${indicatorNames.join("-")}`;
  draft.addChange({
    id,
    source: "discovery",
    title: `Indikator ${indicatorNames.join(", ")} hinzufuegen`,
    description: `Fuegt ${indicatorNames.join(", ")} zur Indikator-Pipeline hinzu`,
    apply: (s) => {
      if (!s.pipeline) s.pipeline = {};
      if (!s.pipeline.indicators) s.pipeline.indicators = [];
      const existing = new Set(s.pipeline.indicators.map((ind: any) => ind.name));
      for (const name of indicatorNames) {
        if (!existing.has(name)) {
          s.pipeline.indicators.push({ name, params: {} });
        }
      }
    },
  });
}
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-lg font-semibold text-white">Feature Discovery</h3>
          <p class="text-sm text-gray-400 mt-1">
            Finde Indikatoren, die statistisch zwischen Gewinn- und Verlusttrades unterscheiden.
          </p>
        </div>
        <div class="flex items-center gap-3">
          <UButton
            :loading="loading"
            :disabled="loading"
            icon="i-heroicons-magnifying-glass"
            @click="runDiscovery"
          >
            {{ data ? 'Erneut scannen' : 'Discovery starten' }}
          </UButton>
          <label class="flex items-center gap-1.5 text-xs text-gray-400 cursor-pointer select-none">
            <input v-model="forceRefresh" type="checkbox" class="accent-primary-500" />
            Neu berechnen
          </label>
        </div>
      </div>
    </template>

    <!-- Streaming progress -->
    <div v-if="loading" class="space-y-4">
      <div class="space-y-2">
        <div class="flex items-center justify-between text-sm">
          <span class="text-gray-400">
            Berechne <span class="text-white font-mono">{{ progressIndicator }}</span>
          </span>
          <span class="text-gray-500">{{ progressStep }}/{{ progressTotal }} ({{ progressPct }}%)</span>
        </div>
        <div class="h-2 rounded-full bg-gray-800 overflow-hidden">
          <div
            class="h-full rounded-full bg-primary-500 transition-all duration-300"
            :style="{ width: `${progressPct}%` }"
          />
        </div>
      </div>

      <div v-if="initInfo" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div class="rounded-lg bg-gray-800 p-3 text-center">
          <p class="text-xs text-gray-400">Trades</p>
          <p class="text-lg font-bold text-white">{{ initInfo.total_trades }}</p>
          <p class="text-xs text-gray-500">{{ initInfo.wins }}W / {{ initInfo.losses }}L</p>
        </div>
        <div class="rounded-lg bg-gray-800 p-3 text-center">
          <p class="text-xs text-gray-400">Indikatoren</p>
          <p class="text-lg font-bold text-white">{{ completedIndicators.length }}</p>
          <p class="text-xs text-gray-500">von {{ progressTotal }}</p>
        </div>
        <div class="rounded-lg bg-gray-800 p-3 text-center">
          <p class="text-xs text-gray-400">Aktuell</p>
          <p class="text-sm font-mono text-white truncate">{{ progressIndicator || '...' }}</p>
        </div>
        <div class="rounded-lg bg-gray-800 p-3 text-center">
          <p class="text-xs text-gray-400">Bars</p>
          <p class="text-lg font-bold text-white">{{ initInfo.bars.toLocaleString() }}</p>
        </div>
      </div>

      <!-- Completed indicators list -->
      <div v-if="completedIndicators.length" class="flex flex-wrap gap-1">
        <UBadge v-for="name in completedIndicators" :key="name" color="neutral" variant="subtle" size="xs">
          {{ name }}
        </UBadge>
      </div>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="py-8 text-center text-red-400">
      {{ error }}
    </div>

    <!-- Final Results -->
    <div v-else-if="data" class="space-y-4">
      <!-- Summary -->
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div class="rounded-lg bg-gray-800 p-3 text-center">
          <p class="text-xs text-gray-400">Trades analysiert</p>
          <p class="text-lg font-bold text-white">{{ data.total_trades }}</p>
          <p class="text-xs text-gray-500">{{ data.wins }}W / {{ data.losses }}L</p>
        </div>
        <div class="rounded-lg bg-gray-800 p-3 text-center">
          <p class="text-xs text-gray-400">Features getestet</p>
          <p class="text-lg font-bold text-white">{{ data.analyzed_features }}</p>
          <p class="text-xs text-gray-500">von {{ data.total_features }}</p>
        </div>
        <div class="rounded-lg bg-gray-800 p-3 text-center">
          <p class="text-xs text-gray-400">Signifikant (p&lt;0.05)</p>
          <p class="text-lg font-bold" :class="significantCount > 0 ? 'text-green-400' : 'text-gray-400'">
            {{ significantCount }}
          </p>
        </div>
        <div class="rounded-lg bg-gray-800 p-3 text-center">
          <p class="text-xs text-gray-400">Indikatoren</p>
          <p class="text-lg font-bold text-white">{{ data.indicators_computed.length }}</p>
        </div>
      </div>

      <!-- Tabs + Filter -->
      <div class="flex items-center justify-between">
        <UTabs v-model="activeTab" :items="tabItems" variant="link" />
        <label class="flex items-center gap-2 text-sm text-gray-400">
          <input v-model="showOnlySignificant" type="checkbox" class="rounded" />
          Nur signifikante
        </label>
      </div>

      <!-- All results table -->
      <div v-if="activeTab === 'all'" class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-700 text-gray-400">
              <th class="px-3 py-2 text-left">#</th>
              <th class="px-3 py-2 text-left">Feature</th>
              <th class="px-3 py-2 text-right">Effect Size</th>
              <th class="px-3 py-2 text-right">Stärke</th>
              <th class="px-3 py-2 text-right">p-Wert</th>
              <th class="px-3 py-2 text-right">AUC</th>
              <th class="px-3 py-2 text-right">Win Ø</th>
              <th class="px-3 py-2 text-right">Loss Ø</th>
              <th class="w-10"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(r, idx) in filteredResults"
              :key="r.feature"
              class="border-b border-gray-800 group"
              :class="{ 'bg-green-900/10': r.significant }"
            >
              <td class="px-3 py-1.5 text-gray-500">{{ idx + 1 }}</td>
              <td class="px-3 py-1.5 font-mono text-xs text-white">
                {{ r.feature }}
                <span v-if="r.indicator" class="text-gray-600 ml-1">({{ r.indicator }})</span>
              </td>
              <td :class="['px-3 py-1.5 text-right font-mono', effectColor(r.effect_size)]">
                {{ fmt(r.effect_size) }}
              </td>
              <td :class="['px-3 py-1.5 text-right text-xs', effectColor(r.effect_size)]">
                {{ effectLabel(r.effect_size) }}
              </td>
              <td :class="['px-3 py-1.5 text-right font-mono', r.significant ? 'text-green-400' : 'text-gray-500']">
                {{ r.p_value < 0.001 ? '<0.001' : fmt(r.p_value, 4) }}
              </td>
              <td :class="['px-3 py-1.5 text-right font-mono', aucColor(r.auc)]">
                {{ fmt(r.auc, 3) }}
              </td>
              <td class="px-3 py-1.5 text-right font-mono text-gray-300">
                {{ fmt(r.win_mean, 3) }}
              </td>
              <td class="px-3 py-1.5 text-right font-mono text-gray-300">
                {{ fmt(r.loss_mean, 3) }}
              </td>
              <td class="px-1 py-1.5">
                <UButton
                  v-if="resolvedStrategyName && r.indicator"
                  icon="i-heroicons-plus"
                  size="xs"
                  :variant="draft.hasChange(`discovery-ind-${r.indicator}`) ? 'solid' : 'ghost'"
                  :color="draft.hasChange(`discovery-ind-${r.indicator}`) ? 'success' : 'neutral'"
                  title="Indikator zur Pipeline hinzufuegen"
                  @click="toggleIndicator([r.indicator!])"
                />
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="!filteredResults.length" class="py-4 text-center text-gray-500">
          Keine {{ showOnlySignificant ? 'signifikanten ' : '' }}Ergebnisse.
        </p>
      </div>

      <!-- Combinations tab -->
      <div v-else-if="activeTab === 'combos'" class="space-y-6">
        <template v-for="(dirLabel, dir) in { long: 'Long', short: 'Short' }" :key="dir">
          <div v-if="filteredCombinations[dir as 'long' | 'short'].length">
            <h4 class="text-sm font-semibold mb-2" :class="dir === 'long' ? 'text-green-400' : 'text-red-400'">
              {{ dirLabel }} ({{ filteredCombinations[dir as 'long' | 'short'].length }})
            </h4>
            <div class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead>
                  <tr class="border-b border-gray-700 text-gray-400">
                    <th class="px-3 py-2 text-left">#</th>
                    <th class="px-3 py-2 text-left">Indikator A</th>
                    <th class="px-3 py-2 text-left">Indikator B</th>
                    <th class="px-3 py-2 text-right">WR Kombi</th>
                    <th class="px-3 py-2 text-right">WR A</th>
                    <th class="px-3 py-2 text-right">WR B</th>
                    <th class="px-3 py-2 text-right">Basis WR</th>
                    <th class="px-3 py-2 text-right">Synergie</th>
                    <th class="px-3 py-2 text-right">Trades</th>
                    <th class="px-3 py-2 text-right">p-Wert</th>
                    <th class="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(c, idx) in filteredCombinations[dir as 'long' | 'short']"
                    :key="`${dir}-${c.feature_a}-${c.feature_b}`"
                    class="border-b border-gray-800 group"
                    :class="{ 'bg-green-900/10': c.significant }"
                  >
                    <td class="px-3 py-1.5 text-gray-500">{{ idx + 1 }}</td>
                    <td class="px-3 py-1.5 text-xs text-white">
                      <span class="font-medium">{{ c.indicator_a || c.feature_a }}</span>
                      <span class="text-gray-500 ml-1">{{ c.op_a === '>' ? '↑' : '↓' }}</span>
                      <span v-if="c.indicator_a" class="text-gray-600 ml-1 font-mono text-[10px]">{{ c.feature_a }}</span>
                    </td>
                    <td class="px-3 py-1.5 text-xs text-white">
                      <span class="font-medium">{{ c.indicator_b || c.feature_b }}</span>
                      <span class="text-gray-500 ml-1">{{ c.op_b === '>' ? '↑' : '↓' }}</span>
                      <span v-if="c.indicator_b" class="text-gray-600 ml-1 font-mono text-[10px]">{{ c.feature_b }}</span>
                    </td>
                    <td class="px-3 py-1.5 text-right font-mono font-bold" :class="c.wr_combined > c.base_wr ? 'text-green-400' : 'text-red-400'">
                      {{ (c.wr_combined * 100).toFixed(1) }}%
                    </td>
                    <td class="px-3 py-1.5 text-right font-mono text-gray-400">
                      {{ (c.wr_a * 100).toFixed(1) }}%
                    </td>
                    <td class="px-3 py-1.5 text-right font-mono text-gray-400">
                      {{ (c.wr_b * 100).toFixed(1) }}%
                    </td>
                    <td class="px-3 py-1.5 text-right font-mono text-gray-500">
                      {{ (c.base_wr * 100).toFixed(1) }}%
                    </td>
                    <td class="px-3 py-1.5 text-right font-mono" :class="c.synergy > 0 ? 'text-green-400' : 'text-orange-400'">
                      {{ c.synergy > 0 ? '+' : '' }}{{ (c.synergy * 100).toFixed(1) }}pp
                    </td>
                    <td class="px-3 py-1.5 text-right font-mono text-gray-300">
                      {{ c.n_trades }}
                    </td>
                    <td :class="['px-3 py-1.5 text-right font-mono', c.significant ? 'text-green-400' : 'text-gray-500']">
                      {{ c.p_value < 0.001 ? '<0.001' : c.p_value.toFixed(4) }}
                    </td>
                    <td class="px-1 py-1.5">
                      <UButton
                        v-if="resolvedStrategyName"
                        icon="i-heroicons-plus"
                        size="xs"
                        :variant="draft.hasChange(`discovery-ind-${getIndicatorNames(c).join('-')}`) ? 'solid' : 'ghost'"
                        :color="draft.hasChange(`discovery-ind-${getIndicatorNames(c).join('-')}`) ? 'success' : 'neutral'"
                        title="Indikatoren zur Pipeline hinzufuegen"
                        @click="toggleIndicator(getIndicatorNames(c))"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
        <p v-if="!filteredCombinations.long.length && !filteredCombinations.short.length" class="py-4 text-center text-gray-500">
          Keine {{ showOnlySignificant ? 'signifikanten ' : '' }}Kombinationen gefunden.
        </p>
      </div>

      <!-- Direction-specific results -->
      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-gray-700 text-gray-400">
              <th class="px-3 py-2 text-left">#</th>
              <th class="px-3 py-2 text-left">Feature</th>
              <th class="px-3 py-2 text-right">Effect Size</th>
              <th class="px-3 py-2 text-right">Stärke</th>
              <th class="px-3 py-2 text-right">p-Wert</th>
              <th class="px-3 py-2 text-right">Win Ø</th>
              <th class="px-3 py-2 text-right">Loss Ø</th>
              <th class="w-10"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(r, idx) in filteredDirectionResults"
              :key="r.feature"
              class="border-b border-gray-800 group"
              :class="{ 'bg-green-900/10': r.significant }"
            >
              <td class="px-3 py-1.5 text-gray-500">{{ idx + 1 }}</td>
              <td class="px-3 py-1.5 font-mono text-xs text-white">
                {{ r.feature }}
                <span v-if="r.indicator" class="text-gray-600 ml-1">({{ r.indicator }})</span>
              </td>
              <td :class="['px-3 py-1.5 text-right font-mono', effectColor(r.effect_size)]">
                {{ fmt(r.effect_size) }}
              </td>
              <td :class="['px-3 py-1.5 text-right text-xs', effectColor(r.effect_size)]">
                {{ effectLabel(r.effect_size) }}
              </td>
              <td :class="['px-3 py-1.5 text-right font-mono', r.significant ? 'text-green-400' : 'text-gray-500']">
                {{ r.p_value < 0.001 ? '<0.001' : fmt(r.p_value, 4) }}
              </td>
              <td class="px-3 py-1.5 text-right font-mono text-gray-300">
                {{ fmt(r.win_mean, 3) }}
              </td>
              <td class="px-3 py-1.5 text-right font-mono text-gray-300">
                {{ fmt(r.loss_mean, 3) }}
              </td>
              <td class="px-1 py-1.5">
                <UButton
                  v-if="resolvedStrategyName && r.indicator"
                  icon="i-heroicons-plus"
                  size="xs"
                  :variant="draft.hasChange(`discovery-ind-${r.indicator}`) ? 'solid' : 'ghost'"
                  :color="draft.hasChange(`discovery-ind-${r.indicator}`) ? 'success' : 'neutral'"
                  title="Indikator zur Pipeline hinzufuegen"
                  @click="toggleIndicator([r.indicator!])"
                />
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="!filteredDirectionResults.length" class="py-4 text-center text-gray-500">
          Keine {{ showOnlySignificant ? 'signifikanten ' : '' }}Ergebnisse für {{ activeTab === 'long' ? 'Long' : 'Short' }}.
        </p>
      </div>
    </div>

    <!-- Empty state -->
    <div v-else class="py-8 text-center text-gray-500">
      Klicke "Discovery starten" um alle verfügbaren Indikatoren gegen die Trades zu testen.
    </div>

  </UCard>
</template>
