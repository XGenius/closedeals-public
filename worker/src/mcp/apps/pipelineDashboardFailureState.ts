export type PipelineDashboardFailureData = {
  generated_at: string;
  product_key: string | null;
};

export type PipelineDashboardFailureState = {
  dataIsStale: boolean;
  displayedProductKey: string;
  subtitle: string;
  error: string;
};

/**
 * Keep an already-rendered dashboard visibly distinct from a fresh result.
 * The returned product key lets the view restore a failed filter selection to
 * the snapshot that is still on screen.
 */
export function getPipelineDashboardFailureState(
  current: PipelineDashboardFailureData | null,
  summary: string,
  formatTimestamp: (value: string) => string,
): PipelineDashboardFailureState {
  if (!current) {
    return {
      dataIsStale: false,
      displayedProductKey: "",
      subtitle: "Current pipeline data could not be loaded.",
      error: `${summary} No pipeline data is currently displayed. No pipeline changes were made. Try refreshing again.`,
    };
  }

  const lastUpdated = formatTimestamp(current.generated_at);
  return {
    dataIsStale: true,
    displayedProductKey: current.product_key ?? "",
    subtitle: `Showing data last updated ${lastUpdated}. ${summary} Existing data may be stale.`,
    error: `${summary} The data last updated ${lastUpdated} is still shown and may be stale. No pipeline changes were made.`,
  };
}
