import { describe, expect, it } from "vitest";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills";
import { SKILL_LIMITS } from "@modelcontextprotocol/server/ext/skills";
import { createMcpServer } from "../index";
import { buildCloseDealsSkillFiles, CLOSEDEALS_SKILL_NAMES, getCloseDealsSkills } from "./catalog";

const files = buildCloseDealsSkillFiles();

/**
 * snake_case words that appear in skill text but are not CloseDeals tools:
 * fields, argument values, statuses, and tools of external connectors.
 */
const NON_TOOL_WORDS = new Set([
  // CloseDeals fields, arguments and values
  "connector_expectations",
  "meeting_date",
  "sales_process",
  "is_expired",
  "calendar_query_status",
  "auto_process",
  "suggested_run_times",
  "scheduled_task_prompt",
  "confirm_send",
  "runs_per_day",
  "next_step",
  "step_file",
  "product_key",
  "contact_id",
  "deal_id",
  "thread_id",
  "draft_id",
  "message_id",
  "body_preview",
  "resources_queried",
  "entity_types",
  "document_chunks",
  "call_prep",
  "meeting_id",
  "company_id",
  "action_items",
  "completed_task_ids",
  "due_date",
  "follow_up_email",
  "deal_stage_suggestion",
  "calendar_event_uid",
  "calendar_sources",
  "query_status",
  "resource_enumeration_complete",
  "pagination_complete",
  "full_reads_complete",
  "items_found",
  "items_supplied",
  "email_query_as_of",
  "account_id",
  "conversation_id",
  "is_unread",
  "email_sources",
  "email_query_status",
  "calendar_events",
  "recent_emails",
  "morning_brief",
  "email_type",
  "calendar_verification",
  "this_run",
  "follow_up",
  "account_brief",
  "expires_in_days",
  "date_range_start",
  "date_range_end",
  "custom_query",
  "export_urls",
  "records_created",
  "processing_notes",
  // external connector tools
  "outlook_calendar_search",
  "outlook_email_search",
  "outlook_create_draft",
  "outlook_send_mail",
  "sharepoint_search",
  "sharepoint_folder_search",
  "chat_message_search",
  "read_resource",
]);

async function connect(role: "member" | "admin" = "member") {
  const catalog = await getCloseDealsSkills();
  expect(catalog).toBeDefined();
  const server = createMcpServer("u-1", "team-1", role, catalog);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "skills-catalog-test", version: "1.0.0" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return client;
}

function frontmatterOf(text: string): Record<string, string> {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) throw new Error("missing frontmatter");
  const out: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const kv = line.match(/^([a-z-]+):\s*(.*)$/);
    if (kv) out[kv[1]] = kv[2];
  }
  return out;
}

describe("CloseDeals skill catalog", () => {
  it("loads strictly and holds exactly the listed skills", async () => {
    const catalog = await getCloseDealsSkills();
    expect(catalog).toBeDefined();
    const names = catalog!.entries.map((entry) => entry.frontmatter.name).sort();
    expect(names).toEqual([...CLOSEDEALS_SKILL_NAMES].sort());
    for (const entry of catalog!.entries) {
      expect(entry.uri).toBe(`skill://closedeals/${entry.frontmatter.name}/SKILL.md`);
    }
  });

  it("names each skill after its folder and keeps descriptions short", () => {
    for (const name of CLOSEDEALS_SKILL_NAMES) {
      const text = files[`${name}/SKILL.md`];
      expect(text, name).toBeDefined();
      const frontmatter = frontmatterOf(text);
      expect(frontmatter.name).toBe(name);
      expect(frontmatter.description?.length ?? 0).toBeGreaterThan(0);
      expect(frontmatter.description.length).toBeLessThan(1024);
    }
  });

  it("lists and serves the skills to a connected client", async () => {
    const client = await connect();
    try {
      const skills = new SkillsClient(client);
      expect(skills.supported).toBe(true);
      const { skills: listed } = await skills.list();
      expect(listed.map((skill) => skill.frontmatter.name).sort()).toEqual([...CLOSEDEALS_SKILL_NAMES].sort());

      const callPrep = listed.find((skill) => skill.frontmatter.name === "call-prep")!;
      expect(callPrep.uri).toBe("skill://closedeals/call-prep/SKILL.md");
      const read = await skills.read(callPrep);
      expect(read.text).toBe(files["call-prep/SKILL.md"]);

      const raw = await client.readResource({ uri: "skill://closedeals/call-prep/SKILL.md" });
      expect(raw.contents[0]).toMatchObject({ uri: "skill://closedeals/call-prep/SKILL.md" });

      const followUps = listed.find((skill) => skill.frontmatter.name === "follow-ups")!;
      const reference = await skills.read(followUps, "reference/scheduled-task.md");
      expect(reference.text).toBe(files["follow-ups/reference/scheduled-task.md"]);
    } finally {
      await client.close();
    }
  });

  it("only names tools the server registers (or known non-tool words)", async () => {
    // Team admins get the team_* tools on top of the member set, and skills may name them.
    const client = await connect("admin");
    try {
      const { tools } = await client.listTools();
      const registered = new Set(tools.map((tool) => tool.name));
      const unknown: string[] = [];
      for (const [path, text] of Object.entries(files)) {
        // The setup skill is generated from the setup guide and has its own tests.
        if (path.startsWith("setup/")) continue;
        for (const word of new Set(text.match(/\b[a-z]+(?:_[a-z]+)+\b/g) ?? [])) {
          if (!registered.has(word) && !NON_TOOL_WORDS.has(word)) unknown.push(`${path}: ${word}`);
        }
      }
      expect(unknown).toEqual([]);
    } finally {
      await client.close();
    }
  });

  it("resolves every markdown link to a file of the same skill", () => {
    for (const [path, text] of Object.entries(files)) {
      const [skill, ...rest] = path.split("/");
      const dir = rest.slice(0, -1);
      for (const match of text.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
        const target = match[1].split("#")[0];
        if (!target || /^[a-z]+:/i.test(target)) continue;
        const resolved: string[] = [...dir];
        for (const part of target.split("/")) {
          if (part === "..") resolved.pop();
          else if (part !== ".") resolved.push(part);
        }
        expect(files, `${path} links to ${target}`).toHaveProperty([`${skill}/${resolved.join("/")}`]);
      }
    }
  });

  it("keeps brand and size rules", () => {
    expect(SKILL_LIMITS).toBeDefined();
    for (const [path, text] of Object.entries(files)) {
      expect(text, path).not.toContain("\u2014");
      expect(new TextEncoder().encode(text).length, path).toBeLessThanOrEqual(100 * 1024);
      if (!path.startsWith("setup/")) expect(text, path).not.toMatch(/\bCRM\b/);
    }
  });
});
