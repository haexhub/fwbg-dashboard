<script setup lang="ts">
import { useStrategyDraftStore } from "~/stores/strategyDraft";

const draft = useStrategyDraftStore();

const toast = useToast();
const saving = ref(false);
const showPreview = ref(false);

const sourceLabel: Record<string, string> = {
  "trade-analytics": "Trade Analytics",
  discovery: "Discovery",
};

const sourceColor: Record<string, string> = {
  "trade-analytics": "text-yellow-400",
  discovery: "text-blue-400",
};

async function save(mode: "overwrite" | "new-version") {
  if (!draft.strategyName) return;
  saving.value = true;
  try {
    const strategy = await $fetch<Record<string, any>>(
      `/api/strategy/strategies/${draft.strategyName}`,
    );
    const modified = draft.applyAll(strategy);

    if (mode === "new-version") {
      const baseName = modified.name || draft.strategyName;
      const versionMatch = baseName.match(/-v(\d+)$/);
      let newName: string;
      if (versionMatch) {
        const next = parseInt(versionMatch[1]) + 1;
        newName = baseName.replace(/-v\d+$/, `-v${next}`);
      } else {
        newName = `${baseName}-v2`;
      }
      modified.name = newName;

      await $fetch("/api/strategy/strategies", {
        method: "POST",
        body: { name: newName, data: modified },
      });

      toast.add({
        title: "Neue Version erstellt",
        description: `${newName} mit ${draft.count} Aenderungen`,
        color: "success",
      });
    } else {
      await $fetch(`/api/strategy/strategies/${draft.strategyName}`, {
        method: "PUT",
        body: modified,
      });

      toast.add({
        title: "Strategie aktualisiert",
        description: `${draft.strategyName} mit ${draft.count} Aenderungen ueberschrieben`,
        color: "success",
      });
    }

    draft.clear();
    showPreview.value = false;
  } catch (e: any) {
    const msg = e?.data?.message || e?.message || "Fehler beim Speichern";
    toast.add({ title: "Fehler", description: msg, color: "error" });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <!-- Floating bar at bottom when changes exist -->
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-full opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="translate-y-full opacity-0"
    >
      <div
        v-if="draft.count > 0"
        class="fixed bottom-0 left-0 right-0 z-50 border-t border-gray-700 bg-gray-900/95 backdrop-blur-sm"
      >
        <div class="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <div class="flex items-center gap-3">
            <UBadge color="primary" variant="solid">
              {{ draft.count }}
            </UBadge>
            <span class="text-sm text-gray-300">
              {{ draft.count === 1 ? "Aenderung" : "Aenderungen" }} fuer
              <span class="font-mono text-white">{{ draft.strategyName }}</span>
            </span>
          </div>

          <div class="flex items-center gap-2">
            <UButton

              variant="ghost"
              color="neutral"
              @click="showPreview = true"
            >
              Anzeigen
            </UButton>
            <UButton

              variant="ghost"
              color="error"
              @click="draft.clear()"
            >
              Verwerfen
            </UButton>
            <UButton

              variant="soft"
              color="neutral"
              :loading="saving"
              @click="save('overwrite')"
            >
              Ueberschreiben
            </UButton>
            <UButton

              variant="solid"
              color="primary"
              :loading="saving"
              @click="save('new-version')"
            >
              Neue Version
            </UButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>

  <!-- Preview modal -->
  <UModal v-model:open="showPreview">
    <template #header>
      <div class="flex items-center justify-between w-full">
        <h3 class="text-lg font-semibold text-white">
          Aenderungen ({{ draft.count }})
        </h3>
      </div>
    </template>

    <template #body>
      <div class="space-y-3">
        <div
          v-for="change in draft.changes"
          :key="change.id"
          class="flex items-start justify-between gap-3 rounded-lg bg-gray-800/50 p-3"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span class="text-sm font-semibold text-white">{{ change.title }}</span>
              <span :class="['text-xs', sourceColor[change.source] ?? 'text-gray-400']">
                {{ sourceLabel[change.source] ?? change.source }}
              </span>
            </div>
            <p class="mt-1 text-xs text-gray-400">{{ change.description }}</p>
          </div>
          <UButton
            icon="i-heroicons-x-mark"
            size="xs"
            variant="ghost"
            color="neutral"
            @click="draft.removeChange(change.id)"
          />
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex items-center justify-between w-full">
        <UButton variant="ghost" color="error" @click="draft.clear(); showPreview = false">
          Alle verwerfen
        </UButton>
        <div class="flex gap-2">
          <UButton
            variant="soft"
            color="neutral"
            :loading="saving"
            @click="save('overwrite')"
          >
            Ueberschreiben
          </UButton>
          <UButton
            variant="solid"
            color="primary"
            :loading="saving"
            @click="save('new-version')"
          >
            Neue Version speichern
          </UButton>
        </div>
      </div>
    </template>
  </UModal>
</template>
