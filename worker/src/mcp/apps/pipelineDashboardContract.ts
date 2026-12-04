export type PipelineDashboardStage = {
  stage: string;
  count: number;
  total_value: number;
};

export type PipelineDashboardProduct = {
  key: string;
  name: string;
};

export type PipelineDashboardStaleDeal = {
  id: string | null;
  name: string;
  stage: string | null;
  value: number | null;
  days_stale: number | null;
};

export type PipelineDashboardStructuredContent = {
  status: "ok" | "empty";
  product_key: string | null;
  products: PipelineDashboardProduct[];
  generated_at: string;
  win_rate_period: { start: string; end: string };
  totals: {
    open_deals: number;
    pipeline_value: number;
    weighted_value: number | null;
  };
  stages: PipelineDashboardStage[];
  win_rate: { percent: number | null; won: number | null; lost: number | null };
  stale_deals: PipelineDashboardStaleDeal[];
};

export type PipelineDashboardFilterOption = {
  value: string;
  label: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function nullableString(value: unknown): string | null | undefined {
  if (value === null) return null;
  return typeof value === "string" ? value : undefined;
}

function nullableNonEmptyString(value: unknown): string | null | undefined {
  if (value === null) return null;
  return nonEmptyString(value);
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function nullableFiniteNumber(value: unknown): number | null | undefined {
  if (value === null) return null;
  return finiteNumber(value);
}

function parseProduct(value: unknown): PipelineDashboardProduct | null {
  if (!isRecord(value)) return null;
  const key = nonEmptyString(value.key);
  const name = nonEmptyString(value.name);
  return key && name ? { key, name } : null;
}

function parseStage(value: unknown): PipelineDashboardStage | null {
  if (!isRecord(value)) return null;
  const stage = nullableString(value.stage);
  const count = finiteNumber(value.count);
  const totalValue = finiteNumber(value.total_value);
  if (typeof stage !== "string" || count === undefined || totalValue === undefined) return null;
  return { stage, count, total_value: totalValue };
}

function parseStaleDeal(value: unknown): PipelineDashboardStaleDeal | null {
  if (!isRecord(value)) return null;
  const id = nullableString(value.id);
  const name = nonEmptyString(value.name);
  const stage = nullableString(value.stage);
  const dealValue = nullableFiniteNumber(value.value);
  const daysStale = nullableFiniteNumber(value.days_stale);
  if (
    id === undefined || !name || stage === undefined || dealValue === undefined
    || daysStale === undefined
  ) return null;
  return {
    id,
    name,
    stage,
    value: dealValue,
    days_stale: daysStale,
  };
}

function parseArray<T>(
  value: unknown,
  parseItem: (item: unknown) => T | null,
): T[] | null {
  if (!Array.isArray(value)) return null;
  const items: T[] = [];
  for (const item of value) {
    const parsed = parseItem(item);
    if (!parsed) return null;
    items.push(parsed);
  }
  return items;
}

/** Parses only complete successful dashboard results, never error payloads. */
export function parsePipelineDashboard(
  value: unknown,
): PipelineDashboardStructuredContent | null {
  if (!isRecord(value)) return null;
  const { status } = value;
  if (status !== "ok" && status !== "empty") return null;

  const productKey = nullableNonEmptyString(value.product_key);
  const generatedAt = nonEmptyString(value.generated_at);
  const products = parseArray(value.products, parseProduct);
  const stages = parseArray(value.stages, parseStage);
  const staleDeals = parseArray(value.stale_deals, parseStaleDeal);
  if (
    productKey === undefined || !generatedAt || !products || !stages || !staleDeals
    || !isRecord(value.win_rate_period) || !isRecord(value.totals) || !isRecord(value.win_rate)
  ) return null;

  const start = nonEmptyString(value.win_rate_period.start);
  const end = nonEmptyString(value.win_rate_period.end);
  const openDeals = finiteNumber(value.totals.open_deals);
  const pipelineValue = finiteNumber(value.totals.pipeline_value);
  const weightedValue = nullableFiniteNumber(value.totals.weighted_value);
  const winRatePercent = nullableFiniteNumber(value.win_rate.percent);
  const won = nullableFiniteNumber(value.win_rate.won);
  const lost = nullableFiniteNumber(value.win_rate.lost);
  if (
    !start || !end || openDeals === undefined || pipelineValue === undefined
    || weightedValue === undefined || winRatePercent === undefined || won === undefined
    || lost === undefined
  ) return null;

  return {
    status,
    product_key: productKey,
    products,
    generated_at: generatedAt,
    win_rate_period: { start, end },
    totals: {
      open_deals: openDeals,
      pipeline_value: pipelineValue,
      weighted_value: weightedValue,
    },
    stages,
    win_rate: { percent: winRatePercent, won, lost },
    stale_deals: staleDeals,
  };
}

/**
 * Include the current filtered scope even when it is no longer an
 * authoritative Company Hub choice, so the select cannot misstate it as all
 * businesses.
 */
export function buildPipelineDashboardFilterOptions(
  products: readonly PipelineDashboardProduct[],
  productKey: string | null,
): PipelineDashboardFilterOption[] {
  const options: PipelineDashboardFilterOption[] = [{
    value: "",
    label: "All businesses",
  }];
  const knownKeys = new Set<string>();

  for (const product of products) {
    if (knownKeys.has(product.key)) continue;
    knownKeys.add(product.key);
    options.push({ value: product.key, label: product.name });
  }

  if (productKey && !knownKeys.has(productKey)) {
    options.push({
      value: productKey,
      label: `Current scope: ${productKey}`,
    });
  }

  return options;
}
