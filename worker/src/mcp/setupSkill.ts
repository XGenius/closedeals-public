import {
  SETUP_CONNECTOR_CHECKS,
  SETUP_RULES,
  SETUP_STEPS,
  type SetupStepKey,
} from "./setupGuide";

export function setupStepFile(key: SetupStepKey): string {
  const index = SETUP_STEPS.findIndex((step) => step.key === key);
  if (index < 0) throw new Error(`Unknown setup step: ${key}`);
  return `steps/${String(index + 1).padStart(2, "0")}-${key.replaceAll("_", "-")}.md`;
}

export function buildSetupSkillFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  for (const [index, step] of SETUP_STEPS.entries()) {
    let content = `# ${index + 1}. ${step.name}\n\n`;
    for (const part of step.parts) {
      if (part.when) {
        content += `Only when get_setup_status lists \`${part.when}\` under conditions:\n\n`;
      }
      content += `${part.text}\n\n`;
    }
    if (step.key !== "complete") {
      content += "When this step is saved, call get_setup_status again and read the file it names.\n";
    }
    files[setupStepFile(step.key)] = content;
  }
  files["reference/connector-checks.md"] =
    "# Connector checks\n\n" +
    "Provider tool names and policies for every setup step that uses a connector.\n\n" +
    `\`\`\`json\n${JSON.stringify(SETUP_CONNECTOR_CHECKS, null, 2)}\n\`\`\`\n`;
  files["SKILL.md"] = `---
name: setup
description: CloseDeals setup guide. Use it to set up or configure a CloseDeals account, or to resume setup that is unfinished.
---

This skill is the CloseDeals setup guide, split so you read only the step you are on. It is the same guide the get_setup_guide tool returns, so do not call get_setup_guide while you follow this skill.

## How to run setup

1. Call get_setup_status. It returns next_step, step_file, conditions, progress and current_context.
2. Read step_file from this skill and follow it exactly. Infer, present, refine, save. Do not present menus.
3. When the step is saved, call get_setup_status again and repeat until next_step is complete.

Where a step says to call get_setup_guide again, call get_setup_status instead. Before the first step that uses a connector (voice_calibration and every step after it), read [reference/connector-checks.md](reference/connector-checks.md) once.

## Rules

${SETUP_RULES.map((rule) => `- ${rule}`).join("\n")}

## Steps

${SETUP_STEPS.map((step, index) => `- [${index + 1}. ${step.name}](${setupStepFile(step.key)})`).join("\n")}
`;
  return files;
}
