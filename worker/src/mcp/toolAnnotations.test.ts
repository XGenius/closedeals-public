/**
 * Directory-readiness guard for the full, unmocked tool surface.
 *
 * Anthropic's connector directory portal flags any tool without
 * `annotations.title` plus a `readOnlyHint` or `destructiveHint`. This test
 * lists tools over a real MCP client connection, so it checks exactly what
 * `tools/list` serializes, for both a member and an admin (team_* tools).
 */
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { createMcpServer } from "./index";

async function listTools(role: string) {
  const server = createMcpServer("u-1", "team-1", role);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "annotations-test", version: "1.0.0" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  const { tools } = await client.listTools();
  const prompts = await client.listPrompts();
  const resources = await client.listResources();
  const instructions = client.getInstructions();
  await client.close();
  return { tools, prompts: prompts.prompts, resources: resources.resources, instructions };
}

describe("tools/list directory annotations", () => {
  for (const role of ["member", "admin"]) {
    it(`every ${role} tool has a title, annotations.title and a read-only or destructive hint`, async () => {
      const listed = await listTools(role);
      if (process.env.DUMP_MCP_SURFACE) {
        writeFileSync(`${process.env.DUMP_MCP_SURFACE}-${role}.json`, JSON.stringify(listed, null, 2));
      }
      expect(listed.tools.length).toBeGreaterThan(60);
      const problems = listed.tools.flatMap((t) => {
        const a = t.annotations ?? {};
        const out: string[] = [];
        if (!t.title) out.push(`${t.name}: no title`);
        if (!a.title) out.push(`${t.name}: no annotations.title`);
        if (a.readOnlyHint === undefined && a.destructiveHint === undefined) {
          out.push(`${t.name}: no readOnlyHint or destructiveHint`);
        }
        if (a.readOnlyHint === true && a.destructiveHint === true) {
          out.push(`${t.name}: both read-only and destructive`);
        }
        if (t.name.length > 64) out.push(`${t.name}: name over 64 characters`);
        return out;
      });
      expect(problems).toEqual([]);
    });
  }
});
