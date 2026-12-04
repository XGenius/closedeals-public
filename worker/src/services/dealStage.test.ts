import { describe, expect, it } from "vitest";
import {
  isClosedLostStage,
  isClosedStage,
  isClosedWonStage,
  isParkedDeal,
  normalizeStageKey,
  salesProcessStages,
  stageProbabilityMap,
  stageWarning,
} from "./dealStage";

describe("normalizeStageKey", () => {
  it("lowercases, collapses separators and trims underscores", () => {
    expect(normalizeStageKey("  Closed Won ")).toBe("closed_won");
    expect(normalizeStageKey("Closed-Lost!")).toBe("closed_lost");
    expect(normalizeStageKey("__x  y__")).toBe("x_y");
    expect(normalizeStageKey(undefined)).toBe("");
    expect(normalizeStageKey(5)).toBe("");
  });
});

describe("closed helpers", () => {
  it("recognises won variants", () => {
    for (const s of ["closed_won", "Closed Won", "Won", "Closed", "closedwon"]) {
      expect(isClosedWonStage(s)).toBe(true);
      expect(isClosedStage(s)).toBe(true);
    }
  });
  it("recognises lost variants", () => {
    for (const s of ["closed_lost", "Closed Lost", "Lost", "closedlost"]) {
      expect(isClosedLostStage(s)).toBe(true);
      expect(isClosedStage(s)).toBe(true);
    }
  });
  it("leaves open stages open", () => {
    for (const s of ["Diligence", "proposal", "Parked", "", null, undefined]) {
      expect(isClosedStage(s)).toBe(false);
    }
  });
});

describe("isParkedDeal", () => {
  it("matches parked stages and statuses", () => {
    expect(isParkedDeal({ stage: "Parked" })).toBe(true);
    expect(isParkedDeal({ stage: "Dormant" })).toBe(true);
    expect(isParkedDeal({ stage: "On Hold" })).toBe(true);
    expect(isParkedDeal({ stage: "proposal", status: "paused" })).toBe(true);
    expect(isParkedDeal({ stage: "proposal", status: "active" })).toBe(false);
    expect(isParkedDeal({})).toBe(false);
  });
});

const ARRAY_OF_STRINGS = { stages: ["Sourced", "Diligence", "Closed", "Parked"] };
const KEYED = {
  alpha: { stages: [{ name: "Intro", probability: 10 }, { key: "demo", probability: "40" }] },
  beta: { stages: ["Intro", "Build"] },
};

describe("salesProcessStages", () => {
  it("handles a top-level array of strings", () => {
    expect(salesProcessStages(ARRAY_OF_STRINGS).map((s) => s.name)).toEqual([
      "Sourced",
      "Diligence",
      "Closed",
      "Parked",
    ]);
  });
  it("handles product-keyed objects with a product key", () => {
    expect(salesProcessStages(KEYED, "beta").map((s) => s.name)).toEqual(["Intro", "Build"]);
    expect(salesProcessStages(KEYED, "alpha")[1]).toEqual({ name: "demo", key: "demo", probability: 40 });
  });
  it("returns the deduped union without a product key", () => {
    expect(salesProcessStages(KEYED).map((s) => s.name)).toEqual(["Intro", "demo", "Build"]);
  });
  it("never throws on odd input", () => {
    for (const v of [null, undefined, 5, "x", [], { stages: "nope" }, { a: null }, { a: { stages: [null, 3, {}] } }]) {
      expect(salesProcessStages(v)).toEqual([]);
    }
  });
});

describe("stageProbabilityMap", () => {
  it("keys by normalized name and key, first wins, only valid probabilities", () => {
    const m = stageProbabilityMap({
      a: { stages: [{ name: "Warm Lead", key: "warm", probability: 30 }, { name: "Cold", probability: 150 }] },
      b: { stages: [{ name: "Warm Lead", probability: 90 }] },
    });
    expect(m.get("warm_lead")).toBe(30);
    expect(m.get("warm")).toBe(30);
    expect(m.has("cold")).toBe(false);
  });
  it("reads top-level stages and tolerates junk", () => {
    expect(stageProbabilityMap({ stages: [{ name: "Pitch", probability: 55 }] }).get("pitch")).toBe(55);
    expect(stageProbabilityMap(null).size).toBe(0);
  });
});

describe("stageWarning", () => {
  it("is null with no configured stages", () => {
    expect(stageWarning(null, null, "Anything")).toBeNull();
    expect(stageWarning({}, "x", "Anything")).toBeNull();
  });
  it("is null for configured, key-matched and closed stages", () => {
    expect(stageWarning(ARRAY_OF_STRINGS, null, "diligence")).toBeNull();
    expect(stageWarning(KEYED, "alpha", "Demo")).toBeNull();
    expect(stageWarning(ARRAY_OF_STRINGS, null, "closed_lost")).toBeNull();
  });
  it("warns with the configured list otherwise", () => {
    expect(stageWarning(ARRAY_OF_STRINGS, null, "negotiation")).toBe(
      `Stage "negotiation" is not one of this pipeline's stages (Sourced, Diligence, Closed, Parked). Use the exact stage name from sales_process.`,
    );
  });
});
