import type { PipelineDashboardStructuredContent } from "./pipelineDashboardContract";
import { sanitizeField } from "../../services/sanitizeText";

const MAX_SELECTION_STRING_LENGTH = 256;

export type PipelineDashboardSelectionPayload = {
  source: "closedeals_pipeline_dashboard";
  data_trust: "untrusted";
  selection_kind: "stage" | "deal";
  product_key: string | null;
  generated_at: string;
  selection: PipelineDashboardStageSelection | PipelineDashboardDealSelection;
};

type PipelineDashboardStageSelection = {
  stage: string;
  open_deals: number;
  pipeline_value: number;
};

type PipelineDashboardDealSelection = {
  deal_id: string | null;
  name: string;
  stage: string | null;
  value: number | null;
  days_stale: number | null;
};

function boundedString(value: string): string {
  // Keep the app's model-context boundary aligned with the repository-wide
  // tenant-input defenses, then apply the dashboard's final hard cap. The
  // context payload is intentionally narrower than the rendered dashboard.
  return sanitizeField(value, MAX_SELECTION_STRING_LENGTH).slice(0, MAX_SELECTION_STRING_LENGTH);
}

function boundedNullableString(value: string | null): string | null {
  return value === null ? null : boundedString(value);
}

/**
 * Creates a small, data-only model-context update from already parsed dashboard
 * data. This helper intentionally has no DOM or host-App dependency.
 */
export function buildPipelineDashboardStageSelection(
  dashboard: PipelineDashboardStructuredContent,
  stage: PipelineDashboardStructuredContent["stages"][number],
): PipelineDashboardSelectionPayload {
  return {
    source: "closedeals_pipeline_dashboard",
    data_trust: "untrusted",
    selection_kind: "stage",
    product_key: boundedNullableString(dashboard.product_key),
    generated_at: boundedString(dashboard.generated_at),
    selection: {
      stage: boundedString(stage.stage),
      open_deals: stage.count,
      pipeline_value: stage.total_value,
    },
  };
}

/** Creates a bounded, data-only selection for one stale deal. */
export function buildPipelineDashboardDealSelection(
  dashboard: PipelineDashboardStructuredContent,
  deal: PipelineDashboardStructuredContent["stale_deals"][number],
): PipelineDashboardSelectionPayload {
  return {
    source: "closedeals_pipeline_dashboard",
    data_trust: "untrusted",
    selection_kind: "deal",
    product_key: boundedNullableString(dashboard.product_key),
    generated_at: boundedString(dashboard.generated_at),
    selection: {
      deal_id: boundedNullableString(deal.id),
      name: boundedString(deal.name),
      stage: boundedNullableString(deal.stage),
      value: deal.value,
      days_stale: deal.days_stale,
    },
  };
}
