/**
 * MCP tool: get_artifact_style
 *
 * Serves the CloseDeals artifact design contract (section order, content
 * rules, stylesheet and skeleton) for one kind of deliverable. Static content:
 * it reads no user data. The contract itself lives in
 * ../presentation/artifactStyle.ts.
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { ARTIFACT_KINDS, buildArtifactStyleGuide } from "../presentation/artifactStyle";

export function registerPresentationTools(server: McpServer): void {
  server.registerTool(
    "get_artifact_style",
    {
      title: "Get Artifact Style",
      annotations: {
        title: "Get Artifact Style",
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      description:
        "Returns the CloseDeals design contract for rendering one kind of deliverable as an artifact: " +
        "when to render, section order, content rules, brand tokens, and the stylesheet and HTML skeleton to use. " +
        "Kinds: call_prep, debrief, morning_brief, account_brief, report, email_drafts, document. " +
        "Static guidance; reads no user data and changes nothing.",
      inputSchema: z.object({
        kind: z
          .enum(ARTIFACT_KINDS)
          .describe(
            "The deliverable to render: call_prep (meeting prep), debrief (post-meeting), morning_brief, " +
              "account_brief (contact or company briefing), report (pipeline, activity, stale deals, team), " +
              "email_drafts (a set of follow-up or reply drafts), or document (ICP, sales process, playbooks and other long-form work).",
          ),
      }),
    },
    async (args) => ({
      content: [{ type: "text" as const, text: buildArtifactStyleGuide(args.kind) }],
    }),
  );
}
