/**
 * The artifact style contract and its tool: every kind serves the full guide,
 * the skeleton only uses classes the stylesheet defines, and the server
 * instructions route deliverables through get_artifact_style.
 */
import { describe, expect, it } from "vitest";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { createMcpServer } from "../index";
import {
  ARTIFACT_KINDS,
  ARTIFACT_SKELETON,
  ARTIFACT_STYLESHEET,
  artifactPresentationNote,
  buildArtifactStyleGuide,
} from "../presentation/artifactStyle";

async function connect() {
  const server = createMcpServer("u-1", "team-1", "member");
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "presentation-test", version: "1.0.0" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return client;
}

describe("artifact style contract", () => {
  it("serves the shared rules, the kind's structure, the stylesheet and the skeleton for every kind", () => {
    for (const kind of ARTIFACT_KINDS) {
      const guide = buildArtifactStyleGuide(kind);
      expect(guide).toContain("# CloseDeals artifact style");
      expect(guide).toContain(ARTIFACT_STYLESHEET);
      expect(guide).toContain(ARTIFACT_SKELETON);
      expect(guide).not.toContain(String.fromCharCode(0x2014));
    }
  });

  it("themes light and dark from tokens and loads nothing but the font import", () => {
    expect(ARTIFACT_STYLESHEET).toContain("@media (prefers-color-scheme:dark)");
    expect(ARTIFACT_STYLESHEET).toContain("--accent:#0FB395");
    expect(ARTIFACT_STYLESHEET.match(/url\(/g)).toHaveLength(1);
    expect(ARTIFACT_SKELETON).not.toMatch(/<script|<img|<iframe|<link/i);
  });

  it("only uses classes in the skeleton that the stylesheet defines", () => {
    const used = new Set(
      [...ARTIFACT_SKELETON.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)),
    );
    const undefinedClasses = [...used].filter((c) => !ARTIFACT_STYLESHEET.includes(`.${c}`));
    expect(undefinedClasses).toEqual([]);
  });

  it("keeps the morning brief wording rules and leaves email delivery as semantic HTML", () => {
    const guide = buildArtifactStyleGuide("morning_brief");
    expect(guide).toContain("calendar_verification.empty_day_verified");
    expect(guide).toContain("calendar_verification.is_complete");
    expect(guide).toContain("Nothing here");
    expect(guide).toContain("send_email still takes the brief body as simple semantic HTML");
  });

  it("points deliverable output at the matching kind", () => {
    const note = artifactPresentationNote("call_prep");
    expect(note).toContain("get_artifact_style");
    expect(note).toContain('kind "call_prep"');
  });
});

describe("get_artifact_style over MCP", () => {
  it("returns the guide for the requested kind", async () => {
    const client = await connect();
    const result = await client.callTool({ name: "get_artifact_style", arguments: { kind: "debrief" } });
    await client.close();
    const text = (result.content as Array<{ type: string; text: string }>)[0].text;
    expect(result.isError).toBeFalsy();
    expect(text).toContain("## Debrief");
    expect(text).toContain(ARTIFACT_STYLESHEET);
  });

  it("is named in the server instructions", async () => {
    const client = await connect();
    const instructions = client.getInstructions() ?? "";
    await client.close();
    expect(instructions).toContain("PRESENTATION:");
    expect(instructions).toContain("get_artifact_style");
    expect(instructions).toContain("account_brief artifact");
  });
});
