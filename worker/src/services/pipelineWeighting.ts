/**
 * Weighted pipeline value: one calculation shared by the morning brief, the
 * pipeline report (generate_report / team_report) and the pipeline dashboard.
 *
 * A deal's effective probability is its explicit `probability` (0-100) when it
 * has one, otherwise the default for its stage. Closed deals are not open
 * pipeline and are excluded by the callers.
 */

import { normalizeStageKey } from "./dealStage";

export const STAGE_DEFAULT_PROBABILITY: Record<string, number> = {
  lead: 10,
  interested: 20,
  qualified: 20,
  meeting_scheduled: 30,
  proposal: 40,
  negotiation: 60,
  verbal: 80,
  verbal_commit: 80,
  closed_won: 100,
  closed_lost: 0,
};

function parseNumber(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  if (typeof raw === "string" && /^\d+(\.\d+)?$/.test(raw.trim())) return parseFloat(raw);
  return null;
}

/**
 * Explicit deal probability (0-100), else the user's own sales_process
 * probability for the stage, else the built-in default for well-known stage
 * names, else 0. Stage lookups use the normalized stage key so "Proposal" and
 * "Closed Won" resolve.
 */
export function effectiveProbability(
  data: Record<string, unknown>,
  stageProbabilities?: Map<string, number>,
): number {
  const explicit = parseNumber(data.probability);
  if (explicit !== null && explicit >= 0 && explicit <= 100) return explicit;
  const key = normalizeStageKey(data.stage);
  const custom = stageProbabilities?.get(key);
  if (custom !== undefined) return custom;
  return STAGE_DEFAULT_PROBABILITY[key] ?? 0;
}

export function weightedDealValue(
  data: Record<string, unknown>,
  stageProbabilities?: Map<string, number>,
): number {
  const value = parseNumber(data.value) ?? 0;
  return (value * effectiveProbability(data, stageProbabilities)) / 100;
}
