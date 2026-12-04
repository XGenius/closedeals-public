import type { McpUiMessageRequest, McpUiMessageResult } from "@modelcontextprotocol/ext-apps";

export const PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT =
  "Analyze my selected CloseDeals pipeline item and recommend the next sales step.";

export const PIPELINE_DASHBOARD_SDK_REQUEST_TIMEOUT_MS = 8_000;
// The app-local deadline is deliberately a little longer than the SDK request
// timeout so a noncompliant host cannot keep the UI and queue pending forever.
export const PIPELINE_DASHBOARD_ASK_CLAUDE_DEADLINE_MS =
  PIPELINE_DASHBOARD_SDK_REQUEST_TIMEOUT_MS + 500;

export type PipelineDashboardMessageCapabilities = {
  message?: {
    text?: unknown;
  } | Record<string, unknown> | null;
};

export type PipelineDashboardAskClaudePlan =
  | {
    kind: "text";
    params: McpUiMessageRequest["params"];
  }
  | { kind: "unsupported" };

export type PipelineDashboardAskClaudeStatus =
  | "succeeded"
  | "rejected"
  | "failed"
  | "stale"
  | "blocked";

export type PipelineDashboardAskClaudeResult = {
  selectionToken: number;
  status: PipelineDashboardAskClaudeStatus;
};

export type PipelineDashboardMessageRequest = (
  params: McpUiMessageRequest["params"],
) => Promise<McpUiMessageResult>;

/**
 * Adds an app-owned deadline to the host promise. The fixed rejection is only
 * an internal control signal; the gate deliberately discards the underlying
 * error so host details cannot reach customer-visible state.
 */
export async function withPipelineDashboardMessageDeadline(
  request: Promise<McpUiMessageResult>,
  deadlineMs = PIPELINE_DASHBOARD_ASK_CLAUDE_DEADLINE_MS,
): Promise<McpUiMessageResult> {
  let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    deadlineTimer = setTimeout(() => {
      reject(new Error("The Pipeline Command Center message deadline elapsed."));
    }, deadlineMs);
  });

  try {
    return await Promise.race([request, deadline]);
  } finally {
    if (deadlineTimer !== undefined) clearTimeout(deadlineTimer);
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * The MCP Apps capability is a map of explicitly supported content
 * modalities. The App may send its fixed text message only when `message.text`
 * is present and object-shaped. Empty, unknown-only, or malformed maps fail
 * closed.
 */
export function planPipelineDashboardAskClaude(
  capabilities: PipelineDashboardMessageCapabilities | undefined,
): PipelineDashboardAskClaudePlan {
  const message = capabilities?.message;
  if (
    !isPlainObject(message)
    || !Object.prototype.hasOwnProperty.call(message, "text")
    || !isPlainObject(message.text)
  ) {
    return { kind: "unsupported" };
  }

  return {
    kind: "text",
    params: {
      role: "user",
      content: [{ type: "text", text: PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT }],
    },
  };
}

/**
 * Couples the fixed chat trigger to one successfully delivered, still-current
 * model-context selection. A selection token may be attempted only once, which
 * prevents double clicks and avoids duplicate turns after an uncertain
 * transport failure. Tenant data is deliberately absent from this API.
 */
export class PipelineDashboardAskClaudeGate {
  #activeSelectionToken = 0;
  #readySelectionToken: number | null = null;
  #attemptedSelectionToken: number | null = null;

  beginSelection(): number {
    this.#activeSelectionToken += 1;
    this.#readySelectionToken = null;
    this.#attemptedSelectionToken = null;
    return this.#activeSelectionToken;
  }

  confirmContext(selectionToken: number): boolean {
    if (selectionToken !== this.#activeSelectionToken) return false;
    this.#readySelectionToken = selectionToken;
    return true;
  }

  invalidate(): void {
    this.#activeSelectionToken += 1;
    this.#readySelectionToken = null;
    this.#attemptedSelectionToken = null;
  }

  isCurrent(selectionToken: number): boolean {
    return selectionToken === this.#activeSelectionToken;
  }

  async ask(
    selectionToken: number,
    plan: PipelineDashboardAskClaudePlan,
    send: PipelineDashboardMessageRequest,
  ): Promise<PipelineDashboardAskClaudeResult> {
    if (
      plan.kind === "unsupported"
      || selectionToken !== this.#activeSelectionToken
      || selectionToken !== this.#readySelectionToken
      || selectionToken === this.#attemptedSelectionToken
    ) {
      return { selectionToken, status: "blocked" };
    }

    this.#attemptedSelectionToken = selectionToken;
    try {
      const result = await send(plan.params);
      if (selectionToken !== this.#activeSelectionToken) {
        return { selectionToken, status: "stale" };
      }
      if (result.isError === true) {
        return { selectionToken, status: "rejected" };
      }
      return { selectionToken, status: "succeeded" };
    } catch {
      if (selectionToken !== this.#activeSelectionToken) {
        return { selectionToken, status: "stale" };
      }
      return { selectionToken, status: "failed" };
    }
  }
}
