<script setup lang="ts">
const props = defineProps<{
  open: boolean;
  strategyName: string;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  started: [jobId: string];
}>();

const { startRun } = useRuns();

const assetClasses = ref<string[]>([]);
const customAssets = ref("");
const description = ref("");
const starting = ref(false);

// Validate signal_rules vs pipeline indicators
const missingIndicators = ref<string[]>([]);

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) return;
    missingIndicators.value = [];
    try {
      const strategy = await $fetch<Record<string, any>>(
        `/api/strategy/strategies/${props.strategyName}`,
      );
      const pipelineNames = new Set(
        (strategy.pipeline?.indicators ?? []).map((ind: any) => ind.name),
      );
      const referencedIndicators = new Set<string>();
      for (const dir of ["long", "short"]) {
        const conditions = strategy.signal_rules?.[dir]?.conditions ?? [];
        for (const c of conditions) {
          if (c.indicator && !pipelineNames.has(c.indicator)) {
            referencedIndicators.add(c.indicator);
          }
        }
      }
      missingIndicators.value = [...referencedIndicators];
    } catch {
      // Ignore validation errors — the run itself will report issues
    }
  },
);

const assetClassOptions = [
  { label: "FOREX", value: "FOREX" },
  { label: "INDEX", value: "INDEX" },
  { label: "COMMODITY", value: "COMMODITY" },
  { label: "CRYPTO", value: "CRYPTO" },
];

async function handleStart() {
  starting.value = true;
  try {
    const opts: {
      strategy_name: string;
      assets?: string[];
      asset_classes?: string[];
      description?: string;
    } = {
      strategy_name: props.strategyName,
    };

    if (assetClasses.value.length) {
      opts.asset_classes = assetClasses.value;
    }

    if (customAssets.value.trim()) {
      opts.assets = customAssets.value
        .split(",")
        .map((a) => a.trim().toUpperCase())
        .filter(Boolean);
    }

    if (description.value.trim()) {
      opts.description = description.value.trim();
    }

    const result = await startRun(opts);
    emit("started", result.job_id);
    emit("update:open", false);
  } finally {
    starting.value = false;
  }
}
</script>

<template>
  <UModal :open="open" @update:open="emit('update:open', $event)">
    <template #header>
      <h3 class="text-lg font-semibold text-white">Start Run</h3>
    </template>

    <template #body>
      <div class="space-y-4">
        <div class="text-sm text-gray-400">
          Strategy:
          <span class="text-white font-medium">{{ strategyName }}</span>
        </div>

        <div
          v-if="missingIndicators.length"
          class="rounded-md border border-warning-500/40 bg-warning-500/10 p-3 text-sm"
        >
          <p class="font-medium text-warning-400 mb-1">
            Fehlende Indikatoren in der Pipeline
          </p>
          <p class="text-gray-300 text-xs mb-2">
            Signal-Rules referenzieren Indikatoren, die nicht in der Pipeline konfiguriert sind.
            Der Run wird wahrscheinlich fehlschlagen.
          </p>
          <ul class="list-disc list-inside text-warning-300 text-xs space-y-0.5">
            <li v-for="ind in missingIndicators" :key="ind">{{ ind }}</li>
          </ul>
        </div>

        <UFormField label="Description (optional)">
          <UInput v-model="description" placeholder="Run description..." />
        </UFormField>

        <UFormField label="Asset Classes">
          <div class="flex gap-2 flex-wrap">
            <UButton
              v-for="opt in assetClassOptions"
              :key="opt.value"
              :variant="assetClasses.includes(opt.value) ? 'solid' : 'outline'"
              size="sm"
              @click="
                assetClasses.includes(opt.value)
                  ? (assetClasses = assetClasses.filter((c) => c !== opt.value))
                  : assetClasses.push(opt.value)
              "
            >
              {{ opt.label }}
            </UButton>
          </div>
          <p class="text-xs text-gray-500 mt-1">
            Leave empty to test all configured assets
          </p>
        </UFormField>

        <UFormField label="Specific Assets (optional)">
          <UInput
            v-model="customAssets"
            placeholder="EURUSD, GBPUSD, GOLD..."
          />
          <p class="text-xs text-gray-500 mt-1">
            Comma-separated. Overrides asset class filter.
          </p>
        </UFormField>
      </div>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2">
        <UButton variant="outline" @click="emit('update:open', false)">
          Cancel
        </UButton>
        <UButton :loading="starting" @click="handleStart">
          Start Run
        </UButton>
      </div>
    </template>
  </UModal>
</template>
