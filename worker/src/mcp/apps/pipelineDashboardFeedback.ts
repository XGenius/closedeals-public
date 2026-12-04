import type {
  PipelineDashboardModelContextOperation,
  PipelineDashboardModelContextOperationStatus,
} from "./pipelineDashboardModelContext";

export type PipelineDashboardFeedback = {
  message: string;
  isError: boolean;
};

export const PIPELINE_DASHBOARD_REFRESH_COMPLETE_MESSAGE = "Pipeline data refreshed.";

/**
 * Maps model-context operation outcomes to concise, customer-visible feedback.
 * A failed request is deliberately described as unconfirmed because the host
 * may have received the request before its acknowledgement failed.
 */
export function getPipelineDashboardModelContextFeedback(
  operation: PipelineDashboardModelContextOperation,
  status: PipelineDashboardModelContextOperationStatus,
): PipelineDashboardFeedback | null {
  if (operation === "selection") {
    if (status === "succeeded") {
      return {
        message: "Selection is ready for Claude.",
        isError: false,
      };
    }
    if (status === "unsupported") {
      return {
        message: "This host did not advertise a compatible context format for this selection. The dashboard remains available.",
        isError: false,
      };
    }
    if (status === "failed") {
      return {
        message: "Selection delivery could not be confirmed. It may still be available to Claude. The dashboard remains available.",
        isError: true,
      };
    }
    return null;
  }

  if (status === "failed") {
    return {
      message: "The previous selection may still be available to Claude because it could not be cleared. The dashboard remains available.",
      isError: true,
    };
  }
  if (status === "unsupported") {
    return {
      message: "The previous selection may still be available to Claude because this host did not advertise a compatible context format to clear it. The dashboard remains available.",
      isError: true,
    };
  }
  return null;
}
