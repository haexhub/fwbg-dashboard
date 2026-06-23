<script setup lang="ts">
import type { CriteriaBaseline } from "~/composables/useAgentsApi";

const api = useAgentsApi();

const assetClasses = ref<string[]>([]);
const baseline = ref<CriteriaBaseline | null>(null);
const selected = ref<string | null>(null);
const yamlText = ref("");
const yamlPath = ref("");
const status = ref<"idle" | "loading" | "loaded" | "error">("idle");
const saving = ref(false);
const calibrating = ref(false);
const message = ref<{ tone: "info" | "success" | "error"; text: string } | null>(null);

async function loadList() {
  status.value = "loading";
  try {
    const res = await api.listCriteria();
    assetClasses.value = res.asset_classes;
    baseline.value = res.baseline;
    if (!selected.value && assetClasses.value.length > 0) {
      selected.value = assetClasses.value[0]!;
    }
    if (selected.value && !assetClasses.value.includes(selected.value)) {
      selected.value = assetClasses.value[0] ?? null;
    }
    status.value = "loaded";
  } catch (err: unknown) {
    status.value = "error";
    message.value = {
      tone: "error",
      text: `fwbg-agents nicht erreichbar: ${(err as Error)?.message ?? err}`,
    };
  }
}

async function loadOne(assetClass: string) {
  try {
    const res = await api.getCriteria(assetClass);
    yamlPath.value = res.path;
    yamlText.value = res.yaml_text;
  } catch (err: unknown) {
    message.value = {
      tone: "error",
      text: `Konnte ${assetClass} nicht laden: ${(err as Error)?.message ?? err}`,
    };
  }
}

async function save() {
  if (!selected.value) return;
  saving.value = true;
  message.value = null;
  try {
    await api.saveCriteria(selected.value, { yaml_text: yamlText.value });
    message.value = { tone: "success", text: `${selected.value} gespeichert.` };
  } catch (err: unknown) {
    message.value = {
      tone: "error",
      text: `Speichern fehlgeschlagen: ${(err as Error)?.message ?? err}`,
    };
  } finally {
    saving.value = false;
  }
}

async function runCalibration() {
  calibrating.value = true;
  message.value = null;
  try {
    const result = await api.calibrate();
    message.value = {
      tone: "success",
      text: `Calibration #${result.id} fertig — ${result.runs_with_elite}/${result.runs_scanned} Runs ausgewertet, ${Object.keys(result.asset_classes_processed).length} Asset-Klassen kalibriert.`,
    };
    await loadList();
    if (selected.value) {
      await loadOne(selected.value);
    }
  } catch (err: unknown) {
    message.value = {
      tone: "error",
      text: `Kalibrierung fehlgeschlagen: ${(err as Error)?.message ?? err}`,
    };
  } finally {
    calibrating.value = false;
  }
}

watch(selected, (v) => {
  if (v) loadOne(v);
});

onMounted(loadList);

const baselineSummary = computed(() => {
  if (!baseline.value) return null;
  const counts = Object.entries(baseline.value.asset_class_counts)
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");
  return {
    ran_at: baseline.value.ran_at,
    runs_scanned: baseline.value.runs_scanned,
    runs_with_elite: baseline.value.runs_with_elite,
    counts: counts || "—",
  };
});
</script>

<template>
  <div class="flex flex-col h-full gap-4 p-4">
    <div class="flex items-center justify-between">
      <h2 class="text-xl font-semibold text-white">Agents · Criteria</h2>
      <UButton
        :loading="calibrating"
        icon="i-heroicons-arrow-path"
        variant="soft"
        @click="runCalibration"
      >
        Recalibrate
      </UButton>
    </div>

    <UAlert
      v-if="message"
      :color="message.tone === 'error' ? 'error' : message.tone === 'success' ? 'success' : 'info'"
      :title="message.text"
      :close-button="{ icon: 'i-heroicons-x-mark', color: 'neutral', variant: 'link' }"
      @close="message = null"
    />

    <UCard v-if="baselineSummary">
      <template #header>
        <h3 class="text-sm font-medium text-gray-300">Kalibrierungs-Baseline (read-only)</h3>
      </template>
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs text-gray-400">
        <div>
          <div class="text-gray-500">Letzter Lauf</div>
          <div class="text-gray-200">{{ new Date(baselineSummary.ran_at).toLocaleString() }}</div>
        </div>
        <div>
          <div class="text-gray-500">Runs gescannt</div>
          <div class="text-gray-200">{{ baselineSummary.runs_scanned }}</div>
        </div>
        <div>
          <div class="text-gray-500">Mit Elites</div>
          <div class="text-gray-200">{{ baselineSummary.runs_with_elite }}</div>
        </div>
        <div>
          <div class="text-gray-500">Asset-Klassen</div>
          <div class="text-gray-200 font-mono">{{ baselineSummary.counts }}</div>
        </div>
      </div>
    </UCard>

    <div class="flex gap-4 flex-1 min-h-0">
      <div class="w-48 shrink-0 flex flex-col gap-1">
        <div v-if="status === 'loading'" class="text-sm text-gray-500 p-2">Laden…</div>
        <button
          v-for="cls in assetClasses"
          :key="cls"
          class="px-3 py-2 rounded text-sm text-left transition-colors"
          :class="selected === cls ? 'bg-primary-600 text-white' : 'text-gray-300 hover:bg-gray-800'"
          @click="selected = cls"
        >
          {{ cls }}
        </button>
        <div
          v-if="!assetClasses.length && status === 'loaded'"
          class="text-xs text-gray-500 px-2 py-1"
        >
          Noch nichts kalibriert. Recalibrate-Button drücken, um aus existierenden fwbg-Runs Schwellen abzuleiten.
        </div>
      </div>

      <div class="flex-1 min-w-0">
        <UCard v-if="selected" class="h-full flex flex-col">
          <template #header>
            <div class="flex items-center justify-between">
              <h3 class="text-base font-medium text-white font-mono">{{ selected }}.yaml</h3>
              <span class="text-xs text-gray-500 font-mono">{{ yamlPath }}</span>
            </div>
          </template>
          <div class="flex flex-col gap-3 flex-1 min-h-0">
            <UTextarea
              v-model="yamlText"
              :rows="22"
              class="w-full font-mono text-xs"
              spellcheck="false"
            />
            <div class="flex gap-2">
              <UButton :loading="saving" @click="save">Speichern</UButton>
              <UButton variant="ghost" @click="loadOne(selected)">Neu laden</UButton>
            </div>
          </div>
        </UCard>
        <div v-else class="text-sm text-gray-500 pt-4">Asset-Klasse wählen oder kalibrieren.</div>
      </div>
    </div>
  </div>
</template>
