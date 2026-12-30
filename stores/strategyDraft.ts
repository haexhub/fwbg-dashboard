import { defineStore } from "pinia";

export interface StrategyChange {
  id: string;
  source: "trade-analytics" | "discovery" | "run-analysis";
  title: string;
  description: string;
  /** Mutates the strategy object in place */
  apply: (strategy: Record<string, any>) => void;
}

export const useStrategyDraftStore = defineStore("strategy-draft", () => {
  const changes = ref<StrategyChange[]>([]);
  const strategyName = ref("");

  const count = computed(() => changes.value.length);

  function init(name: string) {
    strategyName.value = name;
  }

  function addChange(change: StrategyChange) {
    // Toggle: remove if already added
    const idx = changes.value.findIndex((c) => c.id === change.id);
    if (idx >= 0) {
      changes.value.splice(idx, 1);
      return;
    }
    changes.value.push(change);
  }

  function removeChange(id: string) {
    changes.value = changes.value.filter((c) => c.id !== id);
  }

  function hasChange(id: string): boolean {
    return changes.value.some((c) => c.id === id);
  }

  function clear() {
    changes.value = [];
  }

  /** Apply all collected changes to a strategy copy and return it. */
  function applyAll(strategy: Record<string, any>): Record<string, any> {
    const copy = JSON.parse(JSON.stringify(strategy));
    for (const change of changes.value) {
      change.apply(copy);
    }
    return copy;
  }

  return {
    changes,
    strategyName,
    count,
    init,
    addChange,
    removeChange,
    hasChange,
    clear,
    applyAll,
  };
});
