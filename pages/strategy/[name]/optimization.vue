<script setup lang="ts">
const store = useStrategyConfigStore();
const { config } = storeToRefs(store);

// Ensure optimization exists
watch(config, (c) => {
  if (!c) return;
  if (!c.optimization) c.optimization = {};
}, { immediate: true });

// ── Regime Filter Grid ──────────────────────────────────────────────────────
const OPERATORS = [">=", "<=", ">", "<", "==", "!="];
const newConditionValue = ref<Record<number, string>>({});

function addCondition() {
  if (!config.value?.optimization) return;
  if (!config.value.optimization.regime_filter_grid) {
    config.value.optimization.regime_filter_grid = { condition_grids: [] };
  }
  config.value.optimization.regime_filter_grid.condition_grids.push({
    column: "",
    operator: ">=",
    values: [],
    directions: 6,
    else_directions: 0,
  });
}

function removeCondition(index: number) {
  config.value?.optimization?.regime_filter_grid?.condition_grids.splice(index, 1);
}

function addConditionValue(ci: number) {
  const raw = newConditionValue.value[ci]?.trim();
  if (!raw) return;
  const parsed = raw === "null" ? null : Number(raw);
  if (parsed !== null && isNaN(parsed)) return;
  config.value?.optimization?.regime_filter_grid?.condition_grids[ci]?.values.push(parsed);
  newConditionValue.value[ci] = "";
}

function removeConditionValue(ci: number, vi: number) {
  config.value?.optimization?.regime_filter_grid?.condition_grids[ci]?.values.splice(vi, 1);
}

function removeRegimeFilterGrid() {
  if (config.value?.optimization) {
    config.value.optimization.regime_filter_grid = undefined;
  }
}

// ── Indicator Grid ──────────────────────────────────────────────────────────
const pipelineIndicators = computed(() =>
  config.value?.pipeline?.indicators?.map((i) => i.name) ?? [],
);

const newIndicatorName = ref("");
const newParamName = ref<Record<string, string>>({});
const newParamValue = ref<Record<string, string>>({});

function addIndicatorToGrid() {
  if (!config.value?.optimization) return;
  if (!config.value.optimization.indicator_grid) {
    config.value.optimization.indicator_grid = {};
  }
  const name = newIndicatorName.value;
  if (!name) return;
  if (!config.value.optimization.indicator_grid[name]) {
    config.value.optimization.indicator_grid[name] = {};
  }
  newIndicatorName.value = "";
}

function removeIndicatorFromGrid(name: string) {
  if (!config.value?.optimization?.indicator_grid) return;
  delete config.value.optimization.indicator_grid[name];
  if (Object.keys(config.value.optimization.indicator_grid).length === 0) {
    config.value.optimization.indicator_grid = undefined;
  }
}

function addParamToIndicator(indName: string) {
  const paramName = newParamName.value[indName]?.trim();
  if (!paramName || !config.value?.optimization?.indicator_grid?.[indName]) return;
  if (!config.value.optimization.indicator_grid[indName][paramName]) {
    config.value.optimization.indicator_grid[indName][paramName] = [];
  }
  newParamName.value[indName] = "";
}

function removeParam(indName: string, paramName: string) {
  if (!config.value?.optimization?.indicator_grid?.[indName]) return;
  delete config.value.optimization.indicator_grid[indName][paramName];
}

function addGridValue(indName: string, paramName: string) {
  const key = `${indName}.${paramName}`;
  const raw = newParamValue.value[key]?.trim();
  if (!raw) return;
  const parsed = isNaN(Number(raw)) ? raw : Number(raw);
  config.value?.optimization?.indicator_grid?.[indName]?.[paramName]?.push(parsed);
  newParamValue.value[key] = "";
}

function removeGridValue(indName: string, paramName: string, vi: number) {
  config.value?.optimization?.indicator_grid?.[indName]?.[paramName]?.splice(vi, 1);
}

function removeIndicatorGrid() {
  if (config.value?.optimization) {
    config.value.optimization.indicator_grid = undefined;
  }
}

// Available indicators: those in pipeline but not yet in the grid
const availableIndicators = computed(() =>
  pipelineIndicators.value.filter(
    (name) => !config.value?.optimization?.indicator_grid?.[name],
  ),
);

// Available params: those on the indicator but not yet in the grid
function availableParams(indName: string): string[] {
  const ind = config.value?.pipeline?.indicators?.find((i) => i.name === indName);
  if (!ind?.params) return [];
  const gridParams = Object.keys(config.value?.optimization?.indicator_grid?.[indName] ?? {});
  return Object.keys(ind.params).filter((p) => !gridParams.includes(p));
}

// ── Grid Combinations Count ─────────────────────────────────────────────────
const gridCombinations = computed(() => {
  if (!config.value) return 0;
  const opt = config.value.optimization ?? {};

  // Exit strategies: sum of CT values across all instances
  let nExit = 0;
  for (const es of config.value.exit_strategies ?? []) {
    nExit += (es.ct?.length || 1);
  }
  if (nExit === 0) nExit = 1;

  let combos = nExit;
  if (opt.model_hyperparameters_grid?.length) combos *= opt.model_hyperparameters_grid.length;
  if (opt.regime_filter_grid?.condition_grids?.length) {
    for (const cond of opt.regime_filter_grid.condition_grids) {
      if (cond.values.length > 0) combos *= cond.values.length;
    }
  }

  // Indicator grid: cartesian product of all param value lists per indicator
  if (opt.indicator_grid) {
    for (const paramGrid of Object.values(opt.indicator_grid)) {
      let indCombos = 1;
      for (const values of Object.values(paramGrid)) {
        if (values.length > 0) indCombos *= values.length;
      }
      combos *= indCombos;
    }
  }

  return combos;
});
</script>

<template>
  <div v-if="config" class="overflow-y-auto h-full p-1">
    <div class="space-y-6">

      <!-- Grid Combinations Summary -->
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-medium text-white">Optimization</h2>
        <UBadge variant="subtle" color="info" size="lg">
          {{ gridCombinations.toLocaleString() }} Kombinationen
        </UBadge>
      </div>

      <!-- Exit Strategies Summary -->
      <UCard>
        <template #header>
          <h3 class="text-lg font-medium text-white">Exit Strategies</h3>
        </template>

        <div v-if="!config.exit_strategies?.length" class="text-gray-400 text-sm">
          Keine Exit-Strategien konfiguriert. Exit-Strategien werden im Pipeline-Tab hinzugefügt.
        </div>

        <div v-else class="space-y-2">
          <div
            v-for="(es, i) in config.exit_strategies"
            :key="i"
            class="border border-gray-700 rounded-lg p-3"
          >
            <div class="flex items-center gap-2">
              <span class="text-sm font-medium text-white">{{ es.name }}</span>
              <UBadge variant="subtle" color="neutral" size="sm">
                CT: {{ (es.ct ?? [0.5]).join(', ') }}
              </UBadge>
              <UBadge v-if="es.min_rrr" variant="subtle" color="warning" size="sm">
                min RRR: {{ es.min_rrr }}
              </UBadge>
              <UBadge v-if="es.exit_modifier" variant="subtle" color="info" size="sm">
                {{ es.exit_modifier }}
              </UBadge>
            </div>
            <p class="text-xs text-gray-500 mt-1">
              {{ Object.entries(es.params).map(([k, v]) => `${k}=${v}`).join(', ') }}
            </p>
          </div>
          <p class="text-xs text-gray-500">
            Exit-Strategien und ihre Parameter werden im Pipeline-Tab konfiguriert.
          </p>
        </div>
      </UCard>

      <!-- Regime Filter Grid -->
      <UCard v-if="config.optimization?.regime_filter_grid">
        <template #header>
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-medium text-white">Regime Filter Grid</h3>
            <UButton icon="i-heroicons-trash" variant="ghost" color="error" @click="removeRegimeFilterGrid">
              Entfernen
            </UButton>
          </div>
        </template>

        <div class="space-y-3">
          <div
            v-for="(cond, ci) in config.optimization.regime_filter_grid.condition_grids"
            :key="ci"
            class="border border-gray-700 rounded-lg p-3 space-y-3"
          >
            <div class="flex items-center gap-2">
              <span class="text-xs font-medium text-gray-400">Bedingung {{ ci + 1 }}</span>
              <div class="flex-1" />
              <UButton icon="i-heroicons-trash" variant="ghost" color="error" @click="removeCondition(ci)" />
            </div>

            <div class="flex gap-2">
              <UInput v-model="cond.column" placeholder="Spalte (z.B. adx_14)" class="flex-1" />
              <USelect v-model="cond.operator" :items="OPERATORS" class="w-24" />
            </div>

            <div>
              <p class="text-xs text-gray-500 mb-1">Werte</p>
              <div class="flex flex-wrap gap-2 items-center">
                <UBadge
                  v-for="(val, vi) in cond.values"
                  :key="vi"
                  variant="subtle"
                  color="neutral"
                  size="md"
                  class="cursor-pointer"
                  @click="removeConditionValue(ci, vi)"
                >
                  {{ val === null ? 'null' : val }}
                  <UIcon name="i-heroicons-x-mark" class="ml-1 w-3 h-3" />
                </UBadge>
                <div class="flex gap-1">
                  <UInput v-model="newConditionValue[ci]" placeholder="+ (oder 'null')" class="w-28" @keydown.enter="addConditionValue(ci)" />
                  <UButton variant="ghost" @click="addConditionValue(ci)">+</UButton>
                </div>
              </div>
            </div>

            <div class="flex gap-3">
              <UFormField label="Richtungen" class="flex-1">
                <UInput v-model.number="cond.directions" type="number" class="w-full" />
              </UFormField>
              <UFormField label="Else-Richtungen" class="flex-1">
                <UInput v-model.number="cond.else_directions" type="number" class="w-full" />
              </UFormField>
            </div>
          </div>

          <UButton variant="soft" icon="i-heroicons-plus" @click="addCondition">
            Bedingung hinzufügen
          </UButton>
        </div>
      </UCard>
      <UButton v-else variant="soft" icon="i-heroicons-plus" @click="addCondition">
        Regime Filter Grid hinzufügen
      </UButton>

      <!-- Indicator Grid -->
      <UCard v-if="config.optimization?.indicator_grid">
        <template #header>
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-medium text-white">Indicator Grid</h3>
            <UButton icon="i-heroicons-trash" variant="ghost" color="error" @click="removeIndicatorGrid">
              Entfernen
            </UButton>
          </div>
        </template>

        <div class="space-y-4">
          <div
            v-for="(paramGrid, indName) in config.optimization.indicator_grid"
            :key="indName"
            class="border border-gray-700 rounded-lg p-3 space-y-3"
          >
            <div class="flex items-center gap-2">
              <UIcon name="i-heroicons-chart-bar" class="w-4 h-4 text-emerald-400" />
              <span class="text-sm font-medium text-white">{{ indName }}</span>
              <div class="flex-1" />
              <UButton icon="i-heroicons-trash" variant="ghost" color="error" size="xs" @click="removeIndicatorFromGrid(indName as string)" />
            </div>

            <!-- Params -->
            <div
              v-for="(values, paramName) in paramGrid"
              :key="paramName"
              class="ml-4 space-y-1"
            >
              <div class="flex items-center gap-2">
                <span class="text-xs text-gray-400 font-mono">{{ paramName }}</span>
                <div class="flex-1" />
                <UButton icon="i-heroicons-x-mark" variant="ghost" color="error" size="xs" @click="removeParam(indName as string, paramName as string)" />
              </div>
              <div class="flex flex-wrap gap-2 items-center">
                <UBadge
                  v-for="(val, vi) in values"
                  :key="vi"
                  variant="subtle"
                  color="neutral"
                  size="md"
                  class="cursor-pointer"
                  @click="removeGridValue(indName as string, paramName as string, vi)"
                >
                  {{ val }}
                  <UIcon name="i-heroicons-x-mark" class="ml-1 w-3 h-3" />
                </UBadge>
                <div class="flex gap-1">
                  <UInput
                    v-model="newParamValue[`${indName}.${paramName}`]"
                    placeholder="+"
                    class="w-20"
                    @keydown.enter="addGridValue(indName as string, paramName as string)"
                  />
                  <UButton variant="ghost" size="xs" @click="addGridValue(indName as string, paramName as string)">+</UButton>
                </div>
              </div>
            </div>

            <!-- Add param -->
            <div class="ml-4 flex gap-1">
              <USelect
                v-model="newParamName[indName as string]"
                :items="availableParams(indName as string)"
                placeholder="Parameter..."
                class="flex-1"
              />
              <UButton variant="soft" size="xs" icon="i-heroicons-plus" @click="addParamToIndicator(indName as string)">
                Param
              </UButton>
            </div>
          </div>

          <!-- Add indicator -->
          <div v-if="availableIndicators.length" class="flex gap-1">
            <USelect v-model="newIndicatorName" :items="availableIndicators" placeholder="Indicator..." class="flex-1" />
            <UButton variant="soft" icon="i-heroicons-plus" @click="addIndicatorToGrid">
              Indicator
            </UButton>
          </div>
        </div>
      </UCard>
      <UButton
        v-else-if="pipelineIndicators.length"
        variant="soft"
        icon="i-heroicons-plus"
        @click="config!.optimization!.indicator_grid = {}"
      >
        Indicator Grid hinzufügen
      </UButton>

    </div>
  </div>
</template>
