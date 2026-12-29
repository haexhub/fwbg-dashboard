import { describe, it, expect } from "vitest";
import { parseChartMark } from "../../utils/chartMark";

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
