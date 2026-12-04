import { describe, expect, it } from "vitest";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { SERVER_INSTRUCTIONS, SERVER_INSTRUCTIONS_MAX_CHARS } from "./serverInstructions";
import { createMcpServer } from "./index";

async function readMcpSurface() {
  const server = createMcpServer("u-1", "team-1", "member");
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "server-instructions-test", version: "1.0.0" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

  try {
    const instructions = client.getInstructions();
    const { tools } = await client.listTools();
    return { instructions, tools };
  } finally {
    await client.close();
  }
}

describe("MCP server instructions", () => {
  it("serves the instructions within the configured character limit", async () => {
    const { instructions } = await readMcpSurface();

    expect(instructions).toBeDefined();
    expect(instructions).toBe(SERVER_INSTRUCTIONS);
    expect(instructions?.length).toBeLessThanOrEqual(SERVER_INSTRUCTIONS_MAX_CHARS);
    expect(instructions?.length).toBeLessThanOrEqual(3800);
    expect(SERVER_INSTRUCTIONS_MAX_CHARS).toBe(4000);
    expect(SERVER_INSTRUCTIONS_MAX_CHARS).toBeLessThan(4096);
  });

  it("keeps every required rule in the served instructions", async () => {
    const { instructions } = await readMcpSurface();
    const servedInstructions = instructions ?? "";

    for (const rule of [
      "NEVER call it a CRM",
      "get_setup_guide",
      "setup skill",
      "SETUP:",
      "RULES:",
      "Never present numbered options",
      "MULTI-PRODUCT:",
      "product_key",
      "BRIEFINGS:",
      "get_briefing",
      "CONNECTORS:",
      "connector_expectations",
      "PRESENTATION:",
      "get_artifact_style",
      "FOLLOW-UPS:",
      "set_follow_up_automation",
      "record_follow_up_action",
    ]) {
      expect(servedInstructions).toContain(rule);
    }
  });

  it("serves connector details in the get_company_hub description", async () => {
    const { tools } = await readMcpSurface();
    const companyHub = tools.find((tool) => tool.name === "get_company_hub");
    const description = companyHub?.description ?? "";

    expect(description).toContain("resources_queried");
    expect(description).toContain("outlook_email_search");
    expect(description).toContain("outlook_send_mail");
    expect(description).toContain("outlook_respond_to_event");
  });

  it("contains no em dash or en dash", async () => {
    const { instructions } = await readMcpSurface();
    const emDash = String.fromCharCode(0x2014);
    const enDash = String.fromCharCode(0x2013);

    expect(instructions ?? "").not.toContain(emDash);
    expect(instructions ?? "").not.toContain(enDash);
  });
});
