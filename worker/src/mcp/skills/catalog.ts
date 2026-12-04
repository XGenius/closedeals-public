import { SkillCatalog, memorySkillFiles } from "@modelcontextprotocol/server/ext/skills";
import { buildSetupSkillFiles } from "../setupSkill";
import { CALL_PREP_SKILL_FILES } from "./callPrep";
import { CALL_DEBRIEF_SKILL_FILES } from "./callDebrief";
import { MORNING_BRIEF_SKILL_FILES } from "./morningBrief";
import { FOLLOW_UPS_SKILL_FILES } from "./followUps";
import { ACCOUNT_BRIEF_SKILL_FILES } from "./accountBrief";
import { PIPELINE_REVIEW_SKILL_FILES } from "./pipelineReview";
import { SALES_PLAYBOOK_SKILL_FILES } from "./salesPlaybook";
import { INBOUND_LEADS_SKILL_FILES } from "./inboundLeads";

/** Folder names of every skill the CloseDeals connector serves. */
export const CLOSEDEALS_SKILL_NAMES = [
  "setup",
  "call-prep",
  "call-debrief",
  "morning-brief",
  "follow-ups",
  "account-brief",
  "pipeline-review",
  "sales-playbook",
  "inbound-leads",
] as const;

export type CloseDealsSkillName = (typeof CLOSEDEALS_SKILL_NAMES)[number];

function skillFilesByName(): Record<CloseDealsSkillName, Record<string, string>> {
  return {
    setup: buildSetupSkillFiles(),
    "call-prep": CALL_PREP_SKILL_FILES,
    "call-debrief": CALL_DEBRIEF_SKILL_FILES,
    "morning-brief": MORNING_BRIEF_SKILL_FILES,
    "follow-ups": FOLLOW_UPS_SKILL_FILES,
    "account-brief": ACCOUNT_BRIEF_SKILL_FILES,
    "pipeline-review": PIPELINE_REVIEW_SKILL_FILES,
    "sales-playbook": SALES_PLAYBOOK_SKILL_FILES,
    "inbound-leads": INBOUND_LEADS_SKILL_FILES,
  };
}

/** Every skill file keyed by its path under the catalog root, e.g. `call-prep/SKILL.md`. */
export function buildCloseDealsSkillFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  for (const [name, skillFiles] of Object.entries(skillFilesByName())) {
    for (const [path, text] of Object.entries(skillFiles)) files[`${name}/${path}`] = text;
  }
  return files;
}

/** How long a client may reuse skill listings and files before asking again. */
export const SKILL_CACHE_TTL_MS = 5 * 60 * 1000;

let skillsPromise: Promise<SkillCatalog | undefined> | undefined;

/** One memoized strict catalog holding every CloseDeals skill; undefined when it fails to load. */
export function getCloseDealsSkills(): Promise<SkillCatalog | undefined> {
  skillsPromise ??= Promise.resolve().then(() => SkillCatalog.load(
    memorySkillFiles(buildCloseDealsSkillFiles()),
    {
      prefix: "closedeals",
      strict: true,
      // Every user gets the same skill files and they change only on deploy,
      // so clients may cache them briefly and share the cache.
      cacheHint: { ttlMs: SKILL_CACHE_TTL_MS, cacheScope: "public" },
    },
  )).catch((err: unknown) => {
    console.error("[MCP] setup skill catalog failed:", err);
    skillsPromise = undefined;
    return undefined;
  });
  return skillsPromise;
}
