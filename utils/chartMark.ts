import type { Chart } from "klinecharts";

/** A price box (e.g. a sideways phase) and the extreme of the move after it. */
export interface ChartMark {
  start: number;
  end: number;
  low: number;
  high: number;
  target: number;
  targetPrice: number;
}

const MARK_GROUP = "chart-mark";

/** Parse `start,end,low,high,target,targetPrice` (times in ms); null if malformed. */
export function parseChartMark(value: string | undefined): ChartMark | null {
  const parts = value?.split(",") ?? [];
  const numbers = parts.map((part) => (part.trim() ? Number(part) : NaN));
  if (numbers.length !== 6 || !numbers.every(Number.isFinite)) return null;
  const [start, end, low, high, target, targetPrice] = numbers as [
    number, number, number, number, number, number,
  ];
  if (start > end || end > target || low > high) return null;
  return { start, end, low, high, target, targetPrice };
}

/** Draw the mark and show it with as much context on each side as it is wide. */
export function showChartMark(chart: Chart, mark: ChartMark) {
  const times = chart.getDataList().map((bar) => bar.timestamp);
  const first = times.findIndex((time) => time >= mark.start);
  const last = times.findIndex((time) => time >= mark.target);
  if (first < 0 || last < 0) return;

  chart.removeOverlay({ groupId: MARK_GROUP });
  chart.createOverlay({
    name: "rect",
    groupId: MARK_GROUP,
    lock: true,
    points: [
      { timestamp: mark.start, value: mark.high },
      { timestamp: mark.end, value: mark.low },
    ],
  });
  chart.createOverlay({
    name: "segment",
    groupId: MARK_GROUP,
    lock: true,
    points: [
      { timestamp: mark.end, value: (mark.low + mark.high) / 2 },
      { timestamp: mark.target, value: mark.targetPrice },
    ],
    styles: { line: { color: "#f59e0b", size: 2 } },
  });

  const context = last - first + 1;
  const width = chart.getSize("candle_pane", "main")?.width ?? 1000;
  chart.setBarSpace(Math.min(14, Math.max(2, width / (context * 3))));
  chart.scrollToDataIndex(Math.min(times.length - 1, last + context));
}
