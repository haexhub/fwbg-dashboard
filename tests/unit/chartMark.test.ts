import type { Chart } from "klinecharts";
import { describe, it, expect } from "vitest";
import { parseChartLines, parseChartMark, showChartLines, showChartMark } from "../../utils/chartMark";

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
  it("keeps the mark when lines are drawn too, and replaces both on a reload", () => {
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
    for (let load = 0; load < 2; load++) {
      showChartMark(chart, mark);
      showChartLines(chart, lines);
    }
    expect(groups).toHaveLength(3);
  });
});
