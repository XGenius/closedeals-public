import { describe, expect, it } from "vitest";
import { safeStorageFilename } from "./documentMime";

describe("safeStorageFilename", () => {
  it("keeps a normal name", () => {
    expect(safeStorageFilename("Proposal v2.pdf")).toBe("Proposal_v2.pdf");
  });

  it("strips path traversal", () => {
    expect(safeStorageFilename("../../x.pdf")).toBe("x.pdf");
  });

  it("strips backslash paths", () => {
    expect(safeStorageFilename("C:\\Users\\me\\..\\secret.docx")).toBe("secret.docx");
  });

  it("replaces unicode characters", () => {
    expect(safeStorageFilename("résumé.pdf")).toBe("r_sum_.pdf");
  });

  it("never starts with a dot", () => {
    expect(safeStorageFilename("...hidden.pdf")).toBe("hidden.pdf");
  });

  it("falls back for empty results", () => {
    expect(safeStorageFilename("")).toBe("document");
    expect(safeStorageFilename("a/")).toBe("document");
    expect(safeStorageFilename("...")).toBe("document");
  });

  it("truncates to 120 characters", () => {
    expect(safeStorageFilename("a".repeat(300) + ".pdf")).toHaveLength(120);
  });
});
