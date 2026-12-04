import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
  type McpUiHostContext,
} from "@modelcontextprotocol/ext-apps";
import {
  PipelineDashboardAskClaudeGate,
  PIPELINE_DASHBOARD_ASK_CLAUDE_DEADLINE_MS,
  PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT,
  PIPELINE_DASHBOARD_SDK_REQUEST_TIMEOUT_MS,
  planPipelineDashboardAskClaude,
  withPipelineDashboardMessageDeadline,
  type PipelineDashboardAskClaudePlan,
  type PipelineDashboardAskClaudeResult,
} from "../pipelineDashboardAskClaude";
import {
  buildPipelineDashboardFilterOptions,
  parsePipelineDashboard,
  type PipelineDashboardStructuredContent,
} from "../pipelineDashboardContract";
import { getPipelineDashboardFailureState } from "../pipelineDashboardFailureState";
import {
  LatestOnlyPipelineDashboardModelContextQueue,
  planPipelineDashboardContextClear,
  planPipelineDashboardSelectionContext,
  type PipelineDashboardModelContextOperationResult,
} from "../pipelineDashboardModelContext";
import {
  getPipelineDashboardModelContextFeedback,
  PIPELINE_DASHBOARD_REFRESH_COMPLETE_MESSAGE,
} from "../pipelineDashboardFeedback";
import {
  buildPipelineDashboardDealSelection,
  buildPipelineDashboardStageSelection,
  type PipelineDashboardSelectionPayload,
} from "../pipelineDashboardSelection";
import "./pipeline-dashboard.css";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const timestamp = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});
const root = document.querySelector(".dashboard") as HTMLElement;
const subtitle = document.getElementById("subtitle") as HTMLElement;
const metrics = document.getElementById("metrics") as HTMLElement;
const stages = document.getElementById("stages") as HTMLElement;
const stale = document.getElementById("stale") as HTMLElement;
const errorEl = document.getElementById("error") as HTMLElement;
const selectionFeedback = document.getElementById("selection-feedback") as HTMLElement;
const selectionError = document.getElementById("selection-error") as HTMLElement;
const refreshFeedback = document.getElementById("refresh-feedback") as HTMLElement;
const toolbar = document.getElementById("toolbar") as HTMLElement;
const productFilter = document.getElementById("product-filter") as HTMLSelectElement;
const refreshButton = document.getElementById("refresh") as HTMLButtonElement;
const stageTotal = document.getElementById("stage-total") as HTMLElement;
const staleCount = document.getElementById("stale-count") as HTMLElement;

type PipelineDashboardSelectionSummary = {
  label: string;
  title: string;
  details: string;
};

type SelectionFocusFallback = "preserve" | "control" | "refresh";

type ActiveSelectionPanel = {
  token: number;
  control: HTMLButtonElement;
  panel: HTMLElement;
  status: HTMLElement;
  error: HTMLElement;
  fallback: HTMLElement;
  askButton: HTMLButtonElement;
  clearButton: HTMLButtonElement;
  askPlan: PipelineDashboardAskClaudePlan;
  contextReady: boolean;
  askAttempted: boolean;
};

let current: PipelineDashboardStructuredContent | null = null;
let connected = false;
let refreshing = false;
let selectedControl: HTMLButtonElement | null = null;
let activeSelection: ActiveSelectionPanel | null = null;
let selectionFeedbackGeneration = 0;
// This queue relies on the official updateModelContext-then-sendMessage
// semantic: the current model context is consumed by the next user turn sent
// through ui/message. The resolved or rejected ui/message request is the
// protocol acceptance boundary exposed to the app; model completion is not
// tracked. Keep replacement context behind that boundary (or the app-owned
// safety deadline), rather than adding an arbitrary post-acceptance delay.
let messageRequestSettlement: Promise<void> = Promise.resolve();
const app = new App({ name: "CloseDeals Pipeline Command Center", version: "1.0.0" });
const modelContextQueue = new LatestOnlyPipelineDashboardModelContextQueue(
  async (params) => {
    await messageRequestSettlement;
    return app.updateModelContext(params, {
      timeout: PIPELINE_DASHBOARD_SDK_REQUEST_TIMEOUT_MS,
    });
  },
);
const askClaudeGate = new PipelineDashboardAskClaudeGate();

function element(tag: string, className?: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function formattedTimestamp(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf()) ? "an unknown time" : timestamp.format(parsed);
}

function setLiveRegionMessage(region: HTMLElement, message?: string): void {
  region.hidden = true;
  region.textContent = "";
  if (!message) return;
  region.hidden = false;
  region.textContent = message;
}

function setError(message?: string): void {
  setLiveRegionMessage(errorEl, message);
}

function setSelectionFeedback(message?: string, isError = false): void {
  setLiveRegionMessage(selectionFeedback, isError ? undefined : message);
  setLiveRegionMessage(selectionError, isError ? message : undefined);
}

function setRefreshFeedback(message?: string): void {
  setLiveRegionMessage(refreshFeedback, message);
}

function setPanelFeedback(
  selection: ActiveSelectionPanel,
  message?: string,
  isError = false,
): void {
  setLiveRegionMessage(selection.status, isError ? undefined : message);
  setLiveRegionMessage(selection.error, isError ? message : undefined);
}

function showChatFallback(selection: ActiveSelectionPanel, prefix: string): void {
  selection.fallback.hidden = false;
  selection.fallback.textContent = `${prefix} ${PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT}`;
}

function hideChatFallback(selection: ActiveSelectionPanel): void {
  selection.fallback.hidden = true;
  selection.fallback.textContent = "";
}

function updateInteractiveControls(): void {
  const enabled = connected && !refreshing;
  refreshButton.disabled = !enabled;
  productFilter.disabled = !enabled;
  for (const control of root.querySelectorAll<HTMLButtonElement>("[data-selection-control]")) {
    control.disabled = !enabled;
  }

  if (activeSelection) {
    activeSelection.askButton.disabled = !enabled
      || !activeSelection.contextReady
      || activeSelection.askAttempted
      || activeSelection.askPlan.kind === "unsupported";
    activeSelection.clearButton.disabled = refreshing;
  }
}

function showDashboardDataError(
  summary: string,
  resetProductFilter = false,
): void {
  const state = getPipelineDashboardFailureState(current, summary, formattedTimestamp);
  root.dataset.stale = String(state.dataIsStale);
  root.setAttribute("aria-busy", "false");
  subtitle.textContent = state.subtitle;
  if (resetProductFilter) productFilter.value = state.displayedProductKey;
  setRefreshFeedback();
  setError(state.error);
}

function setSelectedControl(
  control: HTMLButtonElement | null,
  panelId?: string,
): void {
  if (selectedControl && selectedControl !== control) {
    selectedControl.setAttribute("aria-pressed", "false");
    selectedControl.setAttribute("aria-expanded", "false");
    selectedControl.removeAttribute("aria-controls");
  }
  selectedControl = control;
  if (control) {
    control.setAttribute("aria-pressed", "true");
    control.setAttribute("aria-expanded", "true");
    if (panelId) control.setAttribute("aria-controls", panelId);
  }
}

function removeActiveSelection(focusFallback: SelectionFocusFallback = "preserve"): boolean {
  const previous = activeSelection;
  const focusWasInsidePanel = previous?.panel.contains(document.activeElement) ?? false;
  const focusWasOnControl = document.activeElement === previous?.control;
  const restoreFocus = focusWasInsidePanel
    || (focusFallback === "refresh" && focusWasOnControl);
  activeSelection = null;
  setSelectedControl(null);
  if (!previous) return false;
  previous.panel.remove();

  // Refresh callers restore focus only after their render/control update. In
  // particular, refresh() must not focus a button it is about to disable.
  if (focusFallback === "control" || (focusFallback === "preserve" && restoreFocus)) {
    const target = !previous.control.isConnected ? refreshButton : previous.control;
    if (target.isConnected) target.focus();
  }
  return restoreFocus;
}

function showClearResult(
  result: PipelineDashboardModelContextOperationResult,
  announceSuccess: boolean,
  feedbackGeneration: number,
): void {
  if (result.status === "stale") return;
  if (result.status === "succeeded") {
    if (announceSuccess && feedbackGeneration === selectionFeedbackGeneration) {
      setSelectionFeedback("Selection cleared.");
    }
    return;
  }
  // A failed clear remains safety-relevant even after a newer row is selected:
  // the older context may still be host-visible until the newer context is
  // acknowledged. showSelectionResult clears this warning only on that success.
  const feedback = getPipelineDashboardModelContextFeedback(result.operation, result.status);
  if (feedback) setSelectionFeedback(feedback.message, feedback.isError);
}

function invalidateSelectionContext(
  announceSuccess = false,
  focusFallback: SelectionFocusFallback = "preserve",
): boolean {
  const feedbackGeneration = ++selectionFeedbackGeneration;
  askClaudeGate.invalidate();
  const restoreFocus = removeActiveSelection(focusFallback);
  const clearRequest = modelContextQueue.invalidate(
    planPipelineDashboardContextClear(app.getHostCapabilities()),
  );
  if (!clearRequest) {
    if (announceSuccess) setSelectionFeedback("Selection cleared.");
    return restoreFocus;
  }

  if (announceSuccess) setSelectionFeedback("Clearing selection from Claude...");
  void clearRequest.then((result) => showClearResult(
    result,
    announceSuccess,
    feedbackGeneration,
  ));
  return restoreFocus;
}

function createSelectionPanel(
  control: HTMLButtonElement,
  token: number,
  summary: PipelineDashboardSelectionSummary,
): ActiveSelectionPanel {
  const panel = element("section", "selection-panel");
  const panelId = `pipeline-selection-${token}`;
  const titleId = `${panelId}-title`;
  panel.id = panelId;
  panel.dataset.selectionPanel = "true";
  panel.setAttribute("aria-labelledby", titleId);

  const copy = element("div", "selection-copy");
  const label = element("p", "selection-label");
  label.textContent = summary.label;
  const title = element("h3", "selection-title");
  title.id = titleId;
  title.textContent = summary.title;
  const details = element("p", "selection-details");
  details.textContent = summary.details;
  copy.append(label, title, details);

  const status = element("p", "selection-state");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.setAttribute("aria-atomic", "true");
  status.hidden = true;

  const error = element("p", "selection-state selection-state-error");
  error.setAttribute("role", "alert");
  error.setAttribute("aria-live", "assertive");
  error.setAttribute("aria-atomic", "true");
  error.hidden = true;

  const fallback = element("p", "selection-fallback");
  fallback.hidden = true;

  const actions = element("div", "selection-actions");
  const askButton = document.createElement("button");
  askButton.type = "button";
  askButton.className = "button";
  askButton.textContent = "Ask Claude";
  askButton.dataset.askClaude = "true";
  askButton.hidden = true;
  askButton.disabled = true;
  const clearButton = document.createElement("button");
  clearButton.type = "button";
  clearButton.className = "button secondary selection-clear";
  clearButton.textContent = "Clear selection";
  clearButton.dataset.clearSelection = "true";
  actions.append(askButton, clearButton);

  panel.append(copy, status, error, fallback, actions);
  control.after(panel);
  setSelectedControl(control, panelId);

  const selection: ActiveSelectionPanel = {
    token,
    control,
    panel,
    status,
    error,
    fallback,
    askButton,
    clearButton,
    askPlan: { kind: "unsupported" },
    contextReady: false,
    askAttempted: false,
  };
  // Live regions announce mutations, not reliable pre-attachment content. The
  // guard prevents this queued pending state from overwriting a fast result.
  queueMicrotask(() => {
    if (
      activeSelection === selection
      && !selection.contextReady
      && selection.status.textContent === ""
      && selection.error.hidden
    ) {
      setPanelFeedback(selection, "Sharing this selection with Claude...");
    }
  });
  return selection;
}

function showAskClaudeResult(
  selection: ActiveSelectionPanel,
  result: PipelineDashboardAskClaudeResult,
): void {
  if (activeSelection !== selection || !askClaudeGate.isCurrent(selection.token)) return;
  switch (result.status) {
    case "stale":
      return;
    case "blocked":
      selection.askButton.disabled = true;
      selection.askButton.textContent = "Reselect to retry";
      setPanelFeedback(
        selection,
        "No new request was sent. Check the chat for an earlier request. Reselect this item before trying again.",
        true,
      );
      showChatFallback(
        selection,
        "If no earlier request appears, ask in chat with this prompt:",
      );
      return;
    case "succeeded":
      selection.askButton.disabled = true;
      selection.askButton.textContent = "Asked Claude";
      setPanelFeedback(selection, "Request sent to Claude.");
      hideChatFallback(selection);
      return;
    case "rejected":
      selection.askButton.disabled = true;
      selection.askButton.textContent = "Reselect to retry";
      setPanelFeedback(
        selection,
        "Claude did not accept the request. No second request was sent.",
        true,
      );
      showChatFallback(selection, "Ask in chat with this prompt:");
      return;
    case "failed":
      selection.askButton.disabled = true;
      selection.askButton.textContent = "Reselect to retry";
      setPanelFeedback(
        selection,
        "The dashboard could not confirm whether Claude received the request. Check the chat before sending it again.",
        true,
      );
      showChatFallback(selection, "If no request appears, ask in chat with this prompt:");
      return;
  }
}

function askClaude(selection: ActiveSelectionPanel): void {
  const askPlan = selection.askPlan;
  if (
    activeSelection !== selection
    || !selection.contextReady
    || selection.askAttempted
    || askPlan.kind === "unsupported"
  ) return;

  selection.askAttempted = true;
  selection.askButton.textContent = "Asking Claude...";
  setPanelFeedback(selection, "Sending your request to Claude...");
  hideChatFallback(selection);
  updateInteractiveControls();

  const messageRequest = askClaudeGate.ask(
    selection.token,
    askPlan,
    (params) => withPipelineDashboardMessageDeadline(
      app.sendMessage(params, { timeout: PIPELINE_DASHBOARD_SDK_REQUEST_TIMEOUT_MS }),
      PIPELINE_DASHBOARD_ASK_CLAUDE_DEADLINE_MS,
    ),
  );
  messageRequestSettlement = messageRequest.then(
    () => undefined,
    () => undefined,
  );
  void messageRequest.then((result) => showAskClaudeResult(selection, result));
}

function showSelectionResult(
  selection: ActiveSelectionPanel,
  result: PipelineDashboardModelContextOperationResult,
): void {
  if (
    activeSelection !== selection
    || !askClaudeGate.isCurrent(selection.token)
    || result.status === "stale"
  ) return;

  if (result.status === "succeeded") {
    if (!askClaudeGate.confirmContext(selection.token)) return;
    setSelectionFeedback();
    selection.contextReady = true;
    selection.askPlan = planPipelineDashboardAskClaude(app.getHostCapabilities());
    selection.askButton.hidden = false;
    if (selection.askPlan.kind === "text") {
      setPanelFeedback(selection, "Selection is ready for Claude.");
      hideChatFallback(selection);
    } else {
      setPanelFeedback(
        selection,
        "Selection is ready for Claude, but this host cannot start a chat turn from the dashboard.",
      );
      showChatFallback(selection, "Ask in chat with this prompt:");
    }
    updateInteractiveControls();
    return;
  }

  const feedback = getPipelineDashboardModelContextFeedback(result.operation, result.status);
  if (feedback) setPanelFeedback(selection, feedback.message, feedback.isError);
  updateInteractiveControls();
}

function selectForClaude(
  control: HTMLButtonElement,
  payload: PipelineDashboardSelectionPayload,
  summary: PipelineDashboardSelectionSummary,
): void {
  selectionFeedbackGeneration += 1;
  setSelectionFeedback();
  const token = askClaudeGate.beginSelection();
  removeActiveSelection();
  const selection = createSelectionPanel(control, token, summary);
  activeSelection = selection;
  selection.askButton.addEventListener("click", () => askClaude(selection));
  selection.clearButton.addEventListener("click", () => {
    if (activeSelection !== selection) return;
    invalidateSelectionContext(true, "control");
  });
  updateInteractiveControls();

  const selectionRequest = modelContextQueue.enqueueSelection(
    planPipelineDashboardSelectionContext(app.getHostCapabilities(), payload),
  );
  void selectionRequest.then((result) => showSelectionResult(selection, result));
}

function renderMetric(label: string, value: string, hint?: string): void {
  const card = element("article", "metric");
  const labelEl = element("p", "metric-label");
  labelEl.textContent = label;
  const valueEl = element("p", "metric-value");
  valueEl.textContent = value;
  card.append(labelEl, valueEl);
  if (hint) {
    const hintEl = element("p", "metric-hint");
    hintEl.textContent = hint;
    card.append(hintEl);
  }
  metrics.append(card);
}

function render(data: PipelineDashboardStructuredContent): void {
  const restoreRefreshFocus = invalidateSelectionContext(false, "refresh");
  current = data;
  root.dataset.stale = "false";
  if (!refreshing) root.setAttribute("aria-busy", "false");
  setError();
  setSelectionFeedback();
  setRefreshFeedback();
  metrics.replaceChildren();
  stages.replaceChildren();
  stale.replaceChildren();

  const selectedName = data.product_key
    ? data.products.find((product) => product.key === data.product_key)?.name ?? data.product_key
    : "all businesses";
  subtitle.textContent = `Current view: ${selectedName}. Updated ${formattedTimestamp(data.generated_at)}.`;

  renderMetric(
    "Open pipeline",
    `${data.totals.open_deals} deal${data.totals.open_deals === 1 ? "" : "s"}`,
    money.format(data.totals.pipeline_value),
  );
  renderMetric(
    "Weighted value",
    data.totals.weighted_value === null ? "Unavailable" : money.format(data.totals.weighted_value),
  );
  renderMetric(
    "Win rate",
    data.win_rate.percent === null ? "Unavailable" : `${data.win_rate.percent}%`,
    `Period: ${formattedTimestamp(data.win_rate_period.start)} to ${formattedTimestamp(data.win_rate_period.end)}`,
  );

  stageTotal.textContent = `${data.stages.length} stage${data.stages.length === 1 ? "" : "s"}`;
  const maxStageValue = Math.max(...data.stages.map((stage) => stage.total_value), 1);
  if (!data.stages.length) {
    const empty = element("p", "empty");
    empty.textContent = "No open deals match this view yet.";
    stages.append(empty);
  }
  for (const stage of data.stages) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "stage";
    button.setAttribute("aria-label", `Select ${stage.stage}, ${stage.count} open deals for Claude`);
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-expanded", "false");
    button.dataset.selectionControl = "true";
    button.disabled = true;

    const row = element("div", "stage-row");
    const title = element("span", "stage-name");
    title.textContent = stage.stage;
    const details = element("span", "stage-details");
    details.textContent = `${stage.count} deal${stage.count === 1 ? "" : "s"} · ${money.format(stage.total_value)}`;
    row.append(title, details);

    const track = element("div", "track");
    const fill = element("div", "fill");
    fill.style.width = `${Math.max((stage.total_value / maxStageValue) * 100, 3)}%`;
    track.append(fill);
    button.append(row, track);
    button.addEventListener("click", () => selectForClaude(
      button,
      buildPipelineDashboardStageSelection(data, stage),
      {
        label: "Selected stage",
        title: stage.stage,
        details: `${stage.count} open deal${stage.count === 1 ? "" : "s"}, ${money.format(stage.total_value)} pipeline value`,
      },
    ));
    stages.append(button);
  }

  staleCount.textContent = `${data.stale_deals.length} deal${data.stale_deals.length === 1 ? "" : "s"}`;
  if (!data.stale_deals.length) {
    const empty = element("p", "empty");
    empty.textContent = "No stale deals are currently flagged.";
    stale.append(empty);
  }
  for (const deal of data.stale_deals) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "stale-row";
    button.setAttribute("aria-label", `Select stale deal ${deal.name} for Claude`);
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-expanded", "false");
    button.dataset.selectionControl = "true";
    button.disabled = true;

    const copy = element("div");
    const name = element("p", "deal-name");
    name.textContent = deal.name;
    const meta = element("p", "deal-meta");
    meta.textContent = [
      deal.stage,
      deal.days_stale === null ? "Age unavailable" : `${Math.floor(deal.days_stale)} days stale`,
    ].filter(Boolean).join(" · ");
    copy.append(name, meta);

    const value = element("span", "deal-value");
    value.textContent = deal.value === null ? "Value unavailable" : money.format(deal.value);
    button.append(copy, value);
    button.addEventListener("click", () => selectForClaude(
      button,
      buildPipelineDashboardDealSelection(data, deal),
      {
        label: "Selected stale deal",
        title: deal.name,
        details: [
          deal.stage,
          deal.days_stale === null ? "Age unavailable" : `${Math.floor(deal.days_stale)} days stale`,
          deal.value === null ? "Value unavailable" : money.format(deal.value),
        ].filter(Boolean).join(" · "),
      },
    ));
    stale.append(button);
  }

  const filterOptions = buildPipelineDashboardFilterOptions(
    data.products,
    data.product_key,
  );
  productFilter.replaceChildren();
  for (const filterOption of filterOptions) {
    const option = document.createElement("option");
    option.value = filterOption.value;
    option.textContent = filterOption.label;
    productFilter.append(option);
  }
  productFilter.value = data.product_key ?? "";
  toolbar.hidden = filterOptions.length === 1;
  updateInteractiveControls();
  if (restoreRefreshFocus) refreshButton.focus();
}

async function refresh(
  productKey?: string,
  resetProductFilterOnError = false,
  announceCompletion = false,
): Promise<void> {
  if (!connected || refreshing) return;

  refreshing = true;
  const restoreRefreshFocus = invalidateSelectionContext(false, "refresh");
  root.setAttribute("aria-busy", "true");
  refreshButton.textContent = "Refreshing...";
  updateInteractiveControls();
  setError();
  setRefreshFeedback();

  try {
    const result = await app.callServerTool({
      name: "show_pipeline_dashboard",
      arguments: productKey ? { product_key: productKey } : {},
    });
    const dashboard = parsePipelineDashboard(result.structuredContent);
    if (!dashboard) throw new Error("The dashboard response was incomplete.");
    render(dashboard);
    if (announceCompletion) setRefreshFeedback(PIPELINE_DASHBOARD_REFRESH_COMPLETE_MESSAGE);
  } catch {
    showDashboardDataError("Refresh failed.", resetProductFilterOnError);
  } finally {
    refreshing = false;
    root.setAttribute("aria-busy", "false");
    refreshButton.textContent = "Refresh";
    updateInteractiveControls();
    if (restoreRefreshFocus) refreshButton.focus();
  }
}

function applySafeArea(ctx: McpUiHostContext): void {
  const insets = ctx.safeAreaInsets;
  root.style.paddingTop = `calc(16px + ${insets?.top ?? 0}px)`;
  root.style.paddingRight = `calc(16px + ${insets?.right ?? 0}px)`;
  root.style.paddingBottom = `calc(16px + ${insets?.bottom ?? 0}px)`;
  root.style.paddingLeft = `calc(16px + ${insets?.left ?? 0}px)`;
}

function hostContext(ctx: McpUiHostContext): void {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  applySafeArea(ctx);
}

app.ontoolresult = (result) => {
  const dashboard = parsePipelineDashboard(result.structuredContent);
  if (dashboard) render(dashboard);
  else {
    invalidateSelectionContext();
    showDashboardDataError("The Pipeline Command Center received an incomplete response.");
  }
};
app.onhostcontextchanged = hostContext;
app.onerror = () => {
  invalidateSelectionContext();
  showDashboardDataError("The dashboard connection encountered an issue.");
};
refreshButton.addEventListener("click", () => refresh(current?.product_key ?? undefined, false, true));
productFilter.addEventListener("change", () => refresh(productFilter.value || undefined, true, true));

app.connect().then(() => {
  connected = true;
  const ctx = app.getHostContext();
  if (ctx) hostContext(ctx);
  updateInteractiveControls();
}).catch(() => {
  root.setAttribute("aria-busy", "false");
  setError("The dashboard could not connect to this host. Interactive controls remain unavailable.");
  updateInteractiveControls();
});
