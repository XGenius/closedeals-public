/**
 * Stage vocabulary helpers shared by every surface that decides whether a deal
 * is open, won, lost or parked. Stage names are user-defined per product in
 * user_profiles.sales_process, so "Closed", "Closed Won" and "closed_won" all
 * have to be recognised. Pure functions, no I/O.
 */

export function normalizeStageKey(stage: unknown): string {
  if (typeof stage !== "string") return "";
  return stage
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

const WON_KEYS = new Set(["closed_won", "won", "closed", "closedwon"]);
const LOST_KEYS = new Set(["closed_lost", "lost", "closedlost"]);
const PARKED_STAGE_KEYS = new Set(["parked", "dormant", "on_hold", "paused"]);
const PARKED_STATUS_KEYS = new Set(["paused", "on_hold", "parked"]);

export function isClosedWonStage(stage: unknown): boolean {
  return WON_KEYS.has(normalizeStageKey(stage));
}

export function isClosedLostStage(stage: unknown): boolean {
  return LOST_KEYS.has(normalizeStageKey(stage));
}

export function isClosedStage(stage: unknown): boolean {
  return isClosedWonStage(stage) || isClosedLostStage(stage);
}

/** A parked deal is still open pipeline but must never be reported as stale. */
export function isParkedDeal(data: Record<string, unknown>): boolean {
  if (!data || typeof data !== "object") return false;
  return (
    PARKED_STAGE_KEYS.has(normalizeStageKey(data.stage)) ||
    PARKED_STATUS_KEYS.has(normalizeStageKey(data.status))
  );
}

export interface ConfiguredStage {
  name: string;
  key?: string;
  probability?: number;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function parseProbability(raw: unknown): number | undefined {
  let n: number | null = null;
  if (typeof raw === "number" && Number.isFinite(raw)) n = raw;
  else if (typeof raw === "string" && /^\d+(\.\d+)?$/.test(raw.trim())) n = parseFloat(raw);
  if (n === null || n < 0 || n > 100) return undefined;
  return n;
}

function stagesFromList(list: unknown): ConfiguredStage[] {
  if (!Array.isArray(list)) return [];
  const out: ConfiguredStage[] = [];
  for (const item of list) {
    if (typeof item === "string") {
      if (item.trim()) out.push({ name: item.trim() });
    } else if (isRecord(item)) {
      const name = typeof item.name === "string" ? item.name.trim() : "";
      const key = typeof item.key === "string" ? item.key.trim() : "";
      if (!name && !key) continue;
      const stage: ConfiguredStage = { name: name || key };
      if (key) stage.key = key;
      const probability = parseProbability(item.probability);
      if (probability !== undefined) stage.probability = probability;
      out.push(stage);
    }
  }
  return out;
}

function dedupe(stages: ConfiguredStage[]): ConfiguredStage[] {
  const seen = new Set<string>();
  const out: ConfiguredStage[] = [];
  for (const s of stages) {
    const k = normalizeStageKey(s.name);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  return out;
}

/**
 * Configured stages for a product. With a productKey, that product's stages;
 * without one, the top-level `stages` (single product accounts) or, when the
 * object is keyed by product, the union across products. Never throws.
 */
export function salesProcessStages(
  salesProcess: unknown,
  productKey?: string | null,
): ConfiguredStage[] {
  try {
    if (!isRecord(salesProcess)) return [];
    if (productKey && isRecord(salesProcess[productKey])) {
      const scoped = stagesFromList((salesProcess[productKey] as Record<string, unknown>).stages);
      if (scoped.length > 0) return dedupe(scoped);
    }
    const top = stagesFromList(salesProcess.stages);
    if (top.length > 0) return dedupe(top);
    if (productKey) return [];
    const union: ConfiguredStage[] = [];
    for (const value of Object.values(salesProcess)) {
      if (isRecord(value)) union.push(...stagesFromList(value.stages));
    }
    return dedupe(union);
  } catch {
    return [];
  }
}

/** Probability by normalized stage name and key, first definition wins. */
export function stageProbabilityMap(salesProcess: unknown): Map<string, number> {
  const map = new Map<string, number>();
  try {
    for (const stage of salesProcessStagesAll(salesProcess)) {
      if (stage.probability === undefined) continue;
      for (const raw of [stage.name, stage.key]) {
        const k = normalizeStageKey(raw);
        if (k && !map.has(k)) map.set(k, stage.probability);
      }
    }
  } catch {
    /* odd input: return what we have */
  }
  return map;
}

/** Like salesProcessStages(sp) but without deduping, so the first definition of a name wins in order. */
function salesProcessStagesAll(salesProcess: unknown): ConfiguredStage[] {
  if (!isRecord(salesProcess)) return [];
  const top = stagesFromList(salesProcess.stages);
  if (top.length > 0) return top;
  const out: ConfiguredStage[] = [];
  for (const value of Object.values(salesProcess)) {
    if (isRecord(value)) out.push(...stagesFromList(value.stages));
  }
  return out;
}

/** Advisory only: never blocks a write. */
export function stageWarning(
  salesProcess: unknown,
  productKey: string | null | undefined,
  stage: string,
): string | null {
  const stages = salesProcessStages(salesProcess, productKey);
  if (stages.length === 0) return null;
  if (isClosedStage(stage)) return null;
  const k = normalizeStageKey(stage);
  for (const s of stages) {
    if (normalizeStageKey(s.name) === k || (s.key && normalizeStageKey(s.key) === k)) return null;
  }
  return `Stage "${stage}" is not one of this pipeline's stages (${stages
    .map((s) => s.name)
    .join(", ")}). Use the exact stage name from sales_process.`;
}
