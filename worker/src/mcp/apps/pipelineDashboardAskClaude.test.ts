import { describe, expect, it, vi } from "vitest";
import {
  PipelineDashboardAskClaudeGate,
  PIPELINE_DASHBOARD_ASK_CLAUDE_DEADLINE_MS,
  PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT,
  PIPELINE_DASHBOARD_SDK_REQUEST_TIMEOUT_MS,
  planPipelineDashboardAskClaude,
  withPipelineDashboardMessageDeadline,
  type PipelineDashboardMessageCapabilities,
} from "./pipelineDashboardAskClaude";

const supportedCapabilities = { message: { text: {} } };
const incompatibleCapabilities: PipelineDashboardMessageCapabilities[] = [
  {},
  { message: {} },
  { message: { image: {} } },
  { message: { text: null } },
  { message: { text: [] } },
  { message: { text: "yes" } },
  { message: null },
];

function deferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
} {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe("Pipeline Command Center Ask Claude plan", () => {
  it("requires explicit message.text support and returns only the fixed user message", () => {
    expect(planPipelineDashboardAskClaude(supportedCapabilities)).toEqual({
      kind: "text",
      params: {
        role: "user",
        content: [{ type: "text", text: PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT }],
      },
    });
    expect(PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT).toBe(
      "Analyze my selected CloseDeals pipeline item and recommend the next sales step.",
    );
    expect(PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT).not.toMatch(
      /deal[_ -]?id|product[_ -]?key|json|untrusted|delimiter|write tool|do not/i,
    );

    for (const capabilities of incompatibleCapabilities) {
      expect(planPipelineDashboardAskClaude(capabilities)).toEqual({ kind: "unsupported" });
    }
    expect(planPipelineDashboardAskClaude(undefined)).toEqual({ kind: "unsupported" });
  });
});

describe("Pipeline Command Center Ask Claude request deadline", () => {
  it("settles at the app-local deadline when a host message promise never settles", async () => {
    expect(PIPELINE_DASHBOARD_ASK_CLAUDE_DEADLINE_MS).toBe(
      PIPELINE_DASHBOARD_SDK_REQUEST_TIMEOUT_MS + 500,
    );
    vi.useFakeTimers();
    try {
      const hostRequest = deferred<Record<string, never>>();
      const result = withPipelineDashboardMessageDeadline(hostRequest.promise);
      let settled = false;
      const observed = result.then(
        () => ({ status: "resolved" as const }),
        (error: unknown) => ({ status: "rejected" as const, error }),
      ).finally(() => {
        settled = true;
      });

      await vi.advanceTimersByTimeAsync(PIPELINE_DASHBOARD_ASK_CLAUDE_DEADLINE_MS - 1);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);

      const outcome = await observed;
      expect(outcome.status).toBe("rejected");
      if (outcome.status !== "rejected") throw new Error("Expected the deadline to reject.");
      expect(outcome.error).toBeInstanceOf(Error);
      expect((outcome.error as Error).message).toBe(
        "The Pipeline Command Center message deadline elapsed.",
      );

      hostRequest.resolve({});
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Pipeline Command Center Ask Claude gate", () => {
  it("never sends before the current selection context succeeds", async () => {
    const gate = new PipelineDashboardAskClaudeGate();
    const send = vi.fn(async () => ({}));
    const token = gate.beginSelection();

    await expect(gate.ask(
      token,
      planPipelineDashboardAskClaude(supportedCapabilities),
      send,
    )).resolves.toMatchObject({ status: "blocked" });
    expect(send).not.toHaveBeenCalled();

    expect(gate.confirmContext(token)).toBe(true);
    await expect(gate.ask(
      token,
      planPipelineDashboardAskClaude(supportedCapabilities),
      send,
    )).resolves.toMatchObject({ status: "succeeded" });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("coalesces a double click into one request", async () => {
    const gate = new PipelineDashboardAskClaudeGate();
    const request = deferred<Record<string, unknown>>();
    const send = vi.fn(() => request.promise);
    const token = gate.beginSelection();
    gate.confirmContext(token);
    const plan = planPipelineDashboardAskClaude(supportedCapabilities);

    const first = gate.ask(token, plan, send);
    const second = gate.ask(token, plan, send);
    await expect(second).resolves.toMatchObject({ status: "blocked" });
    expect(send).toHaveBeenCalledTimes(1);

    request.resolve({});
    await expect(first).resolves.toMatchObject({ status: "succeeded" });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("reports host rejection and transport failure without retrying", async () => {
    const gate = new PipelineDashboardAskClaudeGate();
    const plan = planPipelineDashboardAskClaude(supportedCapabilities);
    const rejectedToken = gate.beginSelection();
    gate.confirmContext(rejectedToken);
    const rejectedSend = vi.fn(async () => ({ isError: true }));

    await expect(gate.ask(rejectedToken, plan, rejectedSend)).resolves.toMatchObject({
      status: "rejected",
    });
    await expect(gate.ask(rejectedToken, plan, rejectedSend)).resolves.toMatchObject({
      status: "blocked",
    });
    expect(rejectedSend).toHaveBeenCalledTimes(1);

    const failedToken = gate.beginSelection();
    gate.confirmContext(failedToken);
    const failure = new Error("timed out");
    const failedSend = vi.fn(async () => { throw failure; });
    const failedResult = await gate.ask(failedToken, plan, failedSend);
    expect(failedResult).toEqual({
      selectionToken: failedToken,
      status: "failed",
    });
    expect(failedResult).not.toHaveProperty("error");
    await expect(gate.ask(failedToken, plan, failedSend)).resolves.toMatchObject({
      status: "blocked",
    });
    expect(failedSend).toHaveBeenCalledTimes(1);
  });

  it("marks an in-flight result stale after reselection or invalidation", async () => {
    const gate = new PipelineDashboardAskClaudeGate();
    const request = deferred<Record<string, unknown>>();
    const token = gate.beginSelection();
    gate.confirmContext(token);
    const sent = gate.ask(
      token,
      planPipelineDashboardAskClaude(supportedCapabilities),
      () => request.promise,
    );

    const replacementToken = gate.beginSelection();
    expect(replacementToken).not.toBe(token);
    request.resolve({});
    await expect(sent).resolves.toMatchObject({ status: "stale" });
    expect(gate.confirmContext(token)).toBe(false);

    gate.invalidate();
    expect(gate.isCurrent(replacementToken)).toBe(false);
  });

  it("consolidates an unsupported plan into the blocked no-request state", async () => {
    const gate = new PipelineDashboardAskClaudeGate();
    const send = vi.fn(async () => ({}));
    const token = gate.beginSelection();
    gate.confirmContext(token);

    await expect(gate.ask(
      token,
      planPipelineDashboardAskClaude({ message: {} }),
      send,
    )).resolves.toMatchObject({ status: "blocked" });
    expect(send).not.toHaveBeenCalled();
  });
});
