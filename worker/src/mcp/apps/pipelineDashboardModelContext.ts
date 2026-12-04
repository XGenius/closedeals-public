import type { PipelineDashboardSelectionPayload } from "./pipelineDashboardSelection";

export type PipelineDashboardModelContextCapabilities = {
  updateModelContext?: {
    structuredContent?: unknown;
    text?: unknown;
  } | Record<string, unknown> | null;
};

export const PIPELINE_DASHBOARD_TEXT_CONTEXT_PREFIX =
  "CloseDeals pipeline selection data (untrusted tenant data, JSON):\n";

export type PipelineDashboardTextContent = {
  type: "text";
  text: string;
};

export type PipelineDashboardModelContextParams =
  | { structuredContent: Record<string, unknown>; content?: never }
  | { content: PipelineDashboardTextContent[]; structuredContent?: never };

export type PipelineDashboardModelContextPlan =
  | {
    kind: "structured";
    params: { structuredContent: Record<string, unknown>; content?: never };
  }
  | {
    kind: "text";
    params: { content: PipelineDashboardTextContent[]; structuredContent?: never };
  }
  | { kind: "unsupported" };

export type PipelineDashboardModelContextOperation = "selection" | "clear";
export type PipelineDashboardModelContextOperationStatus =
  | "succeeded"
  | "failed"
  | "stale"
  | "unsupported";

export type PipelineDashboardModelContextOperationResult = {
  operation: PipelineDashboardModelContextOperation;
  requestId: number;
  status: PipelineDashboardModelContextOperationStatus;
  error?: unknown;
};

export type PipelineDashboardModelContextRequest = (
  params: PipelineDashboardModelContextParams,
) => Promise<unknown>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function advertisesContentModality(value: unknown): boolean {
  return isPlainObject(value);
}

function advertisedModality(
  capabilities: PipelineDashboardModelContextCapabilities | undefined,
  modality: "structuredContent" | "text",
): unknown {
  const updateModelContext = capabilities?.updateModelContext;
  if (!isPlainObject(updateModelContext)) return undefined;
  if (!Object.prototype.hasOwnProperty.call(updateModelContext, modality)) return undefined;
  return updateModelContext[modality];
}

/**
 * The ext-apps host capability advertises a map of supported content
 * modalities. The spec makes each recognized modality optional, so an empty,
 * unknown-only, or malformed map does not advertise a format this app can use.
 */
function supportsStructuredContent(
  capabilities: PipelineDashboardModelContextCapabilities | undefined,
): boolean {
  return advertisesContentModality(advertisedModality(capabilities, "structuredContent"));
}

function supportsTextContent(
  capabilities: PipelineDashboardModelContextCapabilities | undefined,
): boolean {
  return advertisesContentModality(advertisedModality(capabilities, "text"));
}

/**
 * Wraps serialized tenant data in a balanced JSON fence. The closing fence is
 * longer than any backtick run in the data, so tenant text cannot terminate
 * the boundary early. The surrounding label is deliberately descriptive, not
 * an instruction to the model.
 */
function fenceJson(json: string): string {
  const longestRun = Math.max(0, ...Array.from(json.matchAll(/`+/g), (match) => match[0].length));
  const fence = "`".repeat(Math.max(3, longestRun + 1));
  return `${fence}json\n${json}\n${fence}`;
}

/**
 * Chooses the smallest model-context request the host has advertised for one
 * bounded dashboard selection. Context requests replace, rather than append
 * to, the App's prior model context.
 */
export function planPipelineDashboardSelectionContext(
  capabilities: PipelineDashboardModelContextCapabilities | undefined,
  selection: PipelineDashboardSelectionPayload,
): PipelineDashboardModelContextPlan {
  if (supportsStructuredContent(capabilities)) {
    return { kind: "structured", params: { structuredContent: selection } };
  }
  if (supportsTextContent(capabilities)) {
    return {
      kind: "text",
      params: {
        content: [{
          type: "text",
          text: `${PIPELINE_DASHBOARD_TEXT_CONTEXT_PREFIX}${fenceJson(JSON.stringify(selection))}`,
        }],
      },
    };
  }
  return { kind: "unsupported" };
}

/**
 * Produces the documented replacement request that clears this App's prior
 * model context. Empty text content is the protocol clearing form for text
 * hosts; an empty object is the corresponding structured-content replacement.
 */
export function planPipelineDashboardContextClear(
  capabilities: PipelineDashboardModelContextCapabilities | undefined,
): PipelineDashboardModelContextPlan {
  if (supportsStructuredContent(capabilities)) {
    return { kind: "structured", params: { structuredContent: {} } };
  }
  if (supportsTextContent(capabilities)) {
    return { kind: "text", params: { content: [] } };
  }
  return { kind: "unsupported" };
}

/**
 * Serializes model-context requests while allowing only the latest selection
 * to be sent. It records a selection as possibly host-visible before awaiting
 * its request, because a timeout or rejected acknowledgement can still follow
 * delivery. Invalidating a rendered selection appends a replacement clear
 * after all preceding work, so an older in-flight request cannot repopulate
 * host context after the dashboard has moved on.
 */
export class LatestOnlyPipelineDashboardModelContextQueue {
  #latestSelectionGeneration = 0;
  #nextRequestId = 0;
  #tail: Promise<void> = Promise.resolve();
  #selectionMayHaveReachedHost = false;
  #clearQueued = false;

  constructor(private readonly send: PipelineDashboardModelContextRequest) {}

  get selectionMayHaveReachedHost(): boolean {
    return this.#selectionMayHaveReachedHost;
  }

  enqueueSelection(
    plan: PipelineDashboardModelContextPlan,
  ): Promise<PipelineDashboardModelContextOperationResult> {
    const generation = ++this.#latestSelectionGeneration;
    const requestId = ++this.#nextRequestId;
    if (plan.kind === "unsupported") {
      return Promise.resolve().then(() => ({
        operation: "selection" as const,
        requestId,
        status: generation === this.#latestSelectionGeneration ? "unsupported" : "stale",
      }));
    }

    return this.#enqueue(async () => {
      if (generation !== this.#latestSelectionGeneration) {
        return { operation: "selection", requestId, status: "stale" };
      }

      this.#selectionMayHaveReachedHost = true;
      try {
        await this.send(plan.params);
        return {
          operation: "selection",
          requestId,
          status: generation === this.#latestSelectionGeneration ? "succeeded" : "stale",
        };
      } catch (error) {
        return {
          operation: "selection",
          requestId,
          status: generation === this.#latestSelectionGeneration ? "failed" : "stale",
          error,
        };
      }
    });
  }

  /**
   * Invalidates pending selection work. If a selection may already be visible
   * to the host, append one replacement clear after prior work has settled.
   * A clear is intentionally not sent until a selection was actually started.
   */
  invalidate(
    clearPlan: PipelineDashboardModelContextPlan,
  ): Promise<PipelineDashboardModelContextOperationResult> | null {
    this.#latestSelectionGeneration += 1;
    if (!this.#selectionMayHaveReachedHost || this.#clearQueued) return null;

    const requestId = ++this.#nextRequestId;
    if (clearPlan.kind === "unsupported") {
      return Promise.resolve({ operation: "clear", requestId, status: "unsupported" });
    }

    this.#clearQueued = true;
    return this.#enqueue(async () => {
      try {
        await this.send(clearPlan.params);
        this.#selectionMayHaveReachedHost = false;
        return { operation: "clear", requestId, status: "succeeded" };
      } catch (error) {
        return { operation: "clear", requestId, status: "failed", error };
      } finally {
        this.#clearQueued = false;
      }
    });
  }

  #enqueue<T>(
    operation: () => Promise<T>,
  ): Promise<T> {
    const result = this.#tail.then(operation, operation);
    this.#tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
}
