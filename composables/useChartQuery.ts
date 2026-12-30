import { useDebounceFn } from "@vueuse/core";

/**
 * URL query-param persistence for the chart view.
 *
 * Provides reactive computed accessors for every chart-state query param and
 * a debounced `syncToUrl` function that writes current state back to the URL
 * without pushing a new history entry.
 *
 * URL key ↔ meaning
 *   source            data source name (e.g. "dukascopy")
 *   symbol            chart symbol AND trade-overlay asset (e.g. "EURUSD")
 *   timeframe         bar timeframe (e.g. "HOUR")
 *   chartType         kline style — omitted when default "candle_solid"
 *   rangeInterval     range-rect mode (e.g. "1d") — omitted when empty
 *   rangeStartTime    range start HH:MM — only written with rangeInterval
 *   rangeEndTime      range end   HH:MM — only written with rangeInterval
 *   rangeWeekdays     comma-separated day numbers — omitted when "1,2,3,4,5"
 *   rangeUseOpenClose "1" when enabled — omitted otherwise
 *   sessionIds        comma-separated session id list — omitted when empty
 *   indicators        JSON array of active indicators — omitted when empty
 *   mark              box and following move to highlight, see utils/chartMark (preserved, not written here)
 *   lines             straight lines to draw, see utils/chartMark (preserved, not written here)
 *   run               trade-overlay run id (preserved but not written here)
 */

export interface ChartUrlIndicator {
  fqn: string;
  params: Record<string, unknown>;
  columns: string[];
  isSignal: boolean;
}

export interface ChartUrlState {
  source: string;
  symbol: string;
  timeframe: string;
  chartType: string;
  rangeInterval: string;
  rangeStartTime: string;
  rangeEndTime: string;
  rangeWeekdays: number[];
  rangeUseOpenClose: boolean;
  sessionIds: string[];
}

/** A parameter given twice arrives as an array; treat it as malformed. */
function singleValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function useChartQuery() {
  const route = useRoute();
  const router = useRouter();
  const { plugins } = storeToRefs(usePluginStore());

  // ── Reactive query-param accessors ──
  const querySource            = computed(() => route.query.source            as string | undefined);
  const querySymbol            = computed(() => route.query.symbol            as string | undefined);
  const queryTimeframe         = computed(() => route.query.timeframe         as string | undefined);
  const queryChartType         = computed(() => route.query.chartType         as string | undefined);
  const queryRangeInterval     = computed(() => route.query.rangeInterval     as string | undefined);
  const queryRangeStartTime    = computed(() => route.query.rangeStartTime    as string | undefined);
  const queryRangeEndTime      = computed(() => route.query.rangeEndTime      as string | undefined);
  const queryRangeWeekdays     = computed(() => route.query.rangeWeekdays     as string | undefined);
  const queryRangeUseOpenClose = computed(() => route.query.rangeUseOpenClose as string | undefined);
  const querySessionIds        = computed(() => route.query.sessionIds        as string | undefined);
  const queryRunId             = computed(() => route.query.run               as string | undefined);
  const queryIndicators        = computed(() => route.query.indicators        as string | undefined);
  const queryStrategy          = computed(() => route.query.strategy          as string | undefined);
  const queryMark              = computed(() => singleValue(route.query.mark));
  const queryLines             = computed(() => singleValue(route.query.lines));
  const queryDropFlatBars      = computed(() => route.query.dropFlatBars === "1");

  // ── Debounced URL sync ──
  const syncToUrl = useDebounceFn((state: ChartUrlState) => {
    if (!state.source) return;

    const query: Record<string, string> = {};

    // Preserve the trade-overlay run param when active
    if (queryRunId.value) query.run = queryRunId.value;
    // Preserve strategy reference
    if (queryStrategy.value) query.strategy = queryStrategy.value;
    // Preserve mark and lines only while their chart is shown: the prices belong to one symbol
    if (queryMark.value && state.symbol === querySymbol.value) query.mark = queryMark.value;
    if (queryLines.value && state.symbol === querySymbol.value) query.lines = queryLines.value;
    // Preserve drop-flat-bars flag
    if (queryDropFlatBars.value) query.dropFlatBars = "1";

    query.source    = state.source;
    query.symbol    = state.symbol;
    query.timeframe = state.timeframe;
    if (state.chartType !== "candle_solid") query.chartType = state.chartType;

    if (state.rangeInterval) {
      query.rangeInterval  = state.rangeInterval;
      query.rangeStartTime = state.rangeStartTime;
      query.rangeEndTime   = state.rangeEndTime;
      if (state.rangeWeekdays.join(",") !== "1,2,3,4,5") {
        query.rangeWeekdays = state.rangeWeekdays.join(",");
      }
      if (state.rangeUseOpenClose) query.rangeUseOpenClose = "1";
    }

    if (state.sessionIds.length) query.sessionIds = state.sessionIds.join(",");

    // Preserve indicators param — managed separately by syncIndicatorsToUrl
    const existingIndicators = route.query.indicators as string | undefined;
    if (existingIndicators) query.indicators = existingIndicators;

    router.replace({ query });
  }, 500);

  // ── Immediate indicator URL sync ──
  // Updates only the `indicators` query param, preserving everything else.
  function syncIndicatorsToUrl(indicators: ChartUrlIndicator[]) {
    const query = { ...route.query } as Record<string, string>;
    const valid = indicators.filter((ind) =>
      plugins.value.some((p) => p.fqn === ind.fqn),
    );
    if (valid.length > 0) {
      query.indicators = JSON.stringify(valid);
    } else {
      delete query.indicators;
    }
    router.replace({ query });
  }

  return {
    querySource,
    querySymbol,
    queryTimeframe,
    queryChartType,
    queryRangeInterval,
    queryRangeStartTime,
    queryRangeEndTime,
    queryRangeWeekdays,
    queryRangeUseOpenClose,
    querySessionIds,
    queryRunId,
    queryIndicators,
    queryStrategy,
    queryMark,
    queryLines,
    queryDropFlatBars,
    syncToUrl,
    syncIndicatorsToUrl,
  };
}
