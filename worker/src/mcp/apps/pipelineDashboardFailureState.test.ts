import { describe, expect, it } from "vitest";
import { getPipelineDashboardFailureState } from "./pipelineDashboardFailureState";

const formatTimestamp = (value: string) => `formatted ${value}`;

describe("getPipelineDashboardFailureState", () => {
  it("keeps a rendered dashboard marked stale and restores its product key", () => {
    expect(getPipelineDashboardFailureState(
      { generated_at: "2026-08-27T12:00:00.000Z", product_key: "alpha" },
      "Refresh failed.",
      formatTimestamp,
    )).toEqual({
      dataIsStale: true,
      displayedProductKey: "alpha",
      subtitle: "Showing data last updated formatted 2026-08-27T12:00:00.000Z. Refresh failed. Existing data may be stale.",
      error: "Refresh failed. The data last updated formatted 2026-08-27T12:00:00.000Z is still shown and may be stale. No pipeline changes were made.",
    });
  });

  it("uses an initial-load error without presenting nonexistent data as stale", () => {
    expect(getPipelineDashboardFailureState(
      null,
      "The Pipeline Command Center received an incomplete response.",
      formatTimestamp,
    )).toEqual({
      dataIsStale: false,
      displayedProductKey: "",
      subtitle: "Current pipeline data could not be loaded.",
      error: "The Pipeline Command Center received an incomplete response. No pipeline data is currently displayed. No pipeline changes were made. Try refreshing again.",
    });
  });
});
