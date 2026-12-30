import type { Chart } from "klinecharts";
import { describe, it, expect } from "vitest";
import { clearChartMark, parseChartLines, parseChartMark, showChartLines, showChartMark } from "../../utils/chartMark";

describe("parseChartMark", () => {
  it("reads box and target", () => {
    expect(parseChartMark("1000,2000,1.1,1.2,3000,1.3")).toEqual({
      start: 1000,
      end: 2000,
      low: 1.1,
      high: 1.2,
      target: 3000,
      targetPrice: 1.3,
    });
  });

  it.each([
    undefined,
    "",
    "1000,2000,1.1,1.2,3000",
    "1000,2000,1.1,,3000,1.3",
    "1000,2000,x,1.2,3000,1.3",
    "2000,1000,1.1,1.2,3000,1.3",
    "1000,2000,1.2,1.1,3000,1.3",
    "1000,2000,1.1,1.2,1500,1.3",
  ])("ignores a malformed mark: %s", (value) => {
    expect(parseChartMark(value)).toBeNull();
  });
});

describe("parseChartLines", () => {
  it("reads several lines", () => {
    expect(parseChartLines("1000,1.1,2000,1.2,3b82f6;1000,1.3,2000,1.2,ef4444")).toEqual([
      { start: 1000, startPrice: 1.1, end: 2000, endPrice: 1.2, color: "#3b82f6" },
      { start: 1000, startPrice: 1.3, end: 2000, endPrice: 1.2, color: "#ef4444" },
    ]);
  });

  it.each([
    undefined,
    "",
    "1000,1.1,2000,1.2",
    "1000,,2000,1.2,3b82f6",
    "2000,1.1,1000,1.2,3b82f6",
    "1000,1.1,2000,1.2,red",
    "1000,1.1,2000,1.2,3b82f6;",
  ])("ignores malformed lines: %s", (value) => {
    expect(parseChartLines(value)).toEqual([]);
  });
});

describe("drawing", () => {
  it("draws mark and lines together and clears both", () => {
    let groups: string[] = [];
    const chart = {
      createOverlay: ({ groupId }: { groupId: string }) => groups.push(groupId),
      removeOverlay: ({ groupId }: { groupId: string }) => {
        groups = groups.filter((group) => group !== groupId);
      },
      getDataList: () => [],
    } as unknown as Chart;
    const mark = parseChartMark("1000,2000,1.1,1.2,3000,1.3")!;
    const lines = parseChartLines("1000,1.1,2000,1.2,3b82f6");
    showChartMark(chart, mark);
    showChartLines(chart, lines);
    expect(groups).toHaveLength(3);
    clearChartMark(chart);
    expect(groups).toEqual([]);
  });

  it.each([
    { bars: [500, 1000, 2000, 3000, 4000], scrolled: true },
    { bars: [5000, 6000], scrolled: false },
    { bars: [500, 900], scrolled: false },
  ])("moves the view only to loaded bars: $bars", ({ bars, scrolled }) => {
    let calls = 0;
    const chart = {
      createOverlay: () => null,
      removeOverlay: () => true,
      getDataList: () => bars.map((timestamp) => ({ timestamp })),
      getSize: () => ({ width: 1000 }),
      setBarSpace: () => {},
      scrollToDataIndex: () => calls++,
    } as unknown as Chart;
    showChartMark(chart, parseChartMark("1000,2000,1.1,1.2,3000,1.3")!);
    expect(calls > 0).toBe(scrolled);
  });
});
