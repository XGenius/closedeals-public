import { describe, expect, it } from "vitest";
import { effectiveProbability, weightedDealValue } from "./pipelineWeighting";

describe("pipelineWeighting", () => {
  it("uses the explicit probability when set, even 0", () => {
    expect(effectiveProbability({ stage: "proposal", probability: 90 })).toBe(90);
    expect(effectiveProbability({ stage: "proposal", probability: 0 })).toBe(0);
  });

  it("falls back to the stage default, including CloseDeals' own stage names", () => {
    expect(effectiveProbability({ stage: "interested" })).toBe(20);
    expect(effectiveProbability({ stage: "meeting_scheduled" })).toBe(30);
    expect(effectiveProbability({ stage: "verbal_commit", probability: null })).toBe(80);
    expect(effectiveProbability({ stage: "mystery" })).toBe(0);
  });

  it("ignores out-of-range probabilities", () => {
    expect(effectiveProbability({ stage: "lead", probability: 150 })).toBe(10);
  });

  it("weights value by effective probability", () => {
    expect(weightedDealValue({ stage: "negotiation", value: "10000" })).toBe(6000);
    expect(weightedDealValue({ stage: "lead", value: 1000, probability: 50 })).toBe(500);
  });

  it("uses the user's own stage probability between explicit and default", () => {
    const map = new Map([["diligence", 35], ["proposal", 55]]);
    expect(effectiveProbability({ stage: "Diligence" }, map)).toBe(35);
    expect(effectiveProbability({ stage: "Diligence", probability: 10 }, map)).toBe(10);
    expect(effectiveProbability({ stage: "proposal" }, map)).toBe(55);
    expect(effectiveProbability({ stage: "Unknown Stage" }, map)).toBe(0);
    expect(weightedDealValue({ stage: "Diligence", value: 1000 }, map)).toBe(350);
  });

  it("looks up built-in defaults by normalized stage", () => {
    expect(effectiveProbability({ stage: "Proposal" })).toBe(40);
    expect(effectiveProbability({ stage: "Closed Won" })).toBe(100);
    expect(effectiveProbability({ stage: "Meeting Scheduled" })).toBe(30);
  });
});
