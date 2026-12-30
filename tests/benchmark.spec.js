const { test, expect } = require("@playwright/test");
const { stats, report } = require("../tools/benchmark");

test("pool actual frame times, not the rates or percentiles of unequal runs", () => {
  const a = { intervals: Array(18).fill(10) }, b = { intervals: [50, 170] };
  expect(stats([a, b])).toEqual({ frames: 20, fps: 50, p95: 50, p99: 170, worst: 170, slow: 1 });
  expect(() => stats([])).toThrow("Invalid frame intervals");
  expect(() => stats([{ intervals: [20, NaN] }])).toThrow("Invalid frame intervals");
});

test("a slower candidate is reported against the base, never hidden by the interleaved order", () => {
  const trees = [{ sha: "base", bytes: 1000 }, { sha: "after", bytes: 900 }];
  const runs = [0, 1, 1, 0].map((side) => ({ side, profile: "high", level: "dalsland", gpu: "SwiftShader",
    intervals: [side ? 40 : 20], changes: [{ scale: 1 }, { scale: side ? 0.7 : 1 }] }));
  const text = report(trees, runs, true);
  expect(text).toContain("1000 → 900 (-10.0%)");
  expect(text).toContain("50.00 → 25.00 | -50.0% | 20.0 → 40.0");
  expect(text).toContain("1.00 → 0.70");
  expect(report(trees, [], true)).toContain("Races skipped");
});
