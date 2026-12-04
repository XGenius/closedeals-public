import { describe, expect, it } from "vitest";
import {
  getPipelineDashboardModelContextFeedback,
  PIPELINE_DASHBOARD_REFRESH_COMPLETE_MESSAGE,
} from "./pipelineDashboardFeedback";

describe("Pipeline Command Center feedback", () => {
  it("describes successful context delivery without implying a chat turn started", () => {
    expect(getPipelineDashboardModelContextFeedback("selection", "succeeded")).toEqual({
      message: "Selection is ready for Claude.",
      isError: false,
    });
  });

  it("does not claim a failed selection was definitely rejected", () => {
    expect(getPipelineDashboardModelContextFeedback("selection", "failed")).toEqual({
      message: "Selection delivery could not be confirmed. It may still be available to Claude. The dashboard remains available.",
      isError: true,
    });
  });

  it("keeps compatibility and clear failures explicit", () => {
    expect(getPipelineDashboardModelContextFeedback("selection", "unsupported")).toMatchObject({
      message: expect.stringContaining("did not advertise a compatible context format"),
      isError: false,
    });
    expect(getPipelineDashboardModelContextFeedback("clear", "failed")).toMatchObject({
      message: expect.stringContaining("may still be available"),
      isError: true,
    });
    expect(getPipelineDashboardModelContextFeedback("clear", "unsupported")).toMatchObject({
      message: expect.stringContaining("did not advertise a compatible context format"),
      isError: true,
    });
  });

  it("does not announce stale or successful clear operations", () => {
    expect(getPipelineDashboardModelContextFeedback("selection", "stale")).toBeNull();
    expect(getPipelineDashboardModelContextFeedback("clear", "succeeded")).toBeNull();
    expect(PIPELINE_DASHBOARD_REFRESH_COMPLETE_MESSAGE).toBe("Pipeline data refreshed.");
  });
});
