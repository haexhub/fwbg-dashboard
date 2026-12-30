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

/** A straight line, e.g. the side of a triangle or a stop level. */
export interface ChartLine {
  start: number;
  startPrice: number;
  end: number;
  endPrice: number;
  color: string;
}

const MARK_GROUP = "chart-mark";
const LINES_GROUP = "chart-lines";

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

/** Parse `start,price,end,price,rrggbb` lines joined by `;`; empty if any is malformed. */
export function parseChartLines(value: string | undefined): ChartLine[] {
  const lines = (value ? value.split(";") : []).map((line) => {
    const parts = line.split(",");
    const [start, startPrice, end, endPrice] = parts
      .slice(0, 4)
      .map((part) => (part.trim() ? Number(part) : NaN)) as [number, number, number, number];
    const valid =
      parts.length === 5 &&
      [start, startPrice, end, endPrice].every(Number.isFinite) &&
      start < end &&
      /^[0-9a-f]{6}$/i.test(parts[4]!);
    return valid ? { start, startPrice, end, endPrice, color: `#${parts[4]}` } : null;
  });
  return lines.every((line) => line !== null) ? lines : [];
}

/** Remove what the URL drew; the chart keeps overlays when its symbol changes. */
export function clearChartMark(chart: Chart) {
  chart.removeOverlay({ groupId: MARK_GROUP });
  chart.removeOverlay({ groupId: LINES_GROUP });
}

/** Draw the lines and show them with context. */
export function showChartLines(chart: Chart, lines: ChartLine[]) {
  for (const line of lines) {
    chart.createOverlay({
      name: "segment",
      groupId: LINES_GROUP,
      lock: true,
      points: [
        { timestamp: line.start, value: line.startPrice },
        { timestamp: line.end, value: line.endPrice },
      ],
      styles: { line: { color: line.color, size: 2 } },
    });
  }
  showSpan(
    chart,
    Math.min(...lines.map((line) => line.start)),
    Math.max(...lines.map((line) => line.end)),
  );
}

/** Draw the mark and show it with as much context on each side as it is wide. */
export function showChartMark(chart: Chart, mark: ChartMark) {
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
  showSpan(chart, mark.start, mark.target);
}

/** Scroll so that the span has as much context on each side as it is wide. */
function showSpan(chart: Chart, start: number, end: number) {
  const times = chart.getDataList().map((bar) => bar.timestamp);
  const first = times.findIndex((time) => time >= start);
  const last = times.findIndex((time) => time >= end);
  // Outside the loaded bars there is nothing to show; leave the view alone.
  if (first < 0 || last < 0 || times[0]! > end) return;
  const context = last - first + 1;
  const width = chart.getSize("candle_pane", "main")?.width ?? 1000;
  chart.setBarSpace(Math.min(14, Math.max(2, width / (context * 3))));
  chart.scrollToDataIndex(Math.min(times.length - 1, last + context));
}
