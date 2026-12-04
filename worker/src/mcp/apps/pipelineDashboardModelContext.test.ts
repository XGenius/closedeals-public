import { describe, expect, it, vi } from "vitest";
import {
  LatestOnlyPipelineDashboardModelContextQueue,
  PIPELINE_DASHBOARD_TEXT_CONTEXT_PREFIX,
  planPipelineDashboardContextClear,
  planPipelineDashboardSelectionContext,
  type PipelineDashboardModelContextCapabilities,
  type PipelineDashboardModelContextParams,
} from "./pipelineDashboardModelContext";
import type { PipelineDashboardSelectionPayload } from "./pipelineDashboardSelection";

const selection: PipelineDashboardSelectionPayload = {
  source: "closedeals_pipeline_dashboard",
  data_trust: "untrusted",
  selection_kind: "stage",
  product_key: "alpha",
  generated_at: "2026-08-28T12:00:00.000Z",
  selection: { stage: "proposal", open_deals: 2, pipeline_value: 3000 },
};

const structuredCapabilities = { updateModelContext: { structuredContent: {} } };
const textCapabilities = { updateModelContext: { text: {} } };
const incompatibleCapabilities: PipelineDashboardModelContextCapabilities[] = [
  { updateModelContext: {} },
  { updateModelContext: { unknown: {} } },
  { updateModelContext: { image: {} } },
  { updateModelContext: { structuredContent: null } },
  { updateModelContext: { text: null } },
  { updateModelContext: { structuredContent: [] } },
  { updateModelContext: { structuredContent: "malformed", text: [] } },
  { updateModelContext: null },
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

async function flushQueue(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe("Pipeline Command Center model-context plans", () => {
  it("prefers structured content, falls back to compact text, and reports unsupported hosts", () => {
    expect(planPipelineDashboardSelectionContext(structuredCapabilities, selection)).toEqual({
      kind: "structured",
      params: { structuredContent: selection },
    });
    expect(planPipelineDashboardSelectionContext(textCapabilities, selection)).toEqual({
      kind: "text",
      params: {
        content: [{
          type: "text",
          text: `${PIPELINE_DASHBOARD_TEXT_CONTEXT_PREFIX}`
            + "```json\n"
            + JSON.stringify(selection)
            + "\n```",
        }],
      },
    });
    expect(planPipelineDashboardSelectionContext(undefined, selection)).toEqual({
      kind: "unsupported",
    });
  });

  it("uses a balanced fence longer than hostile backtick runs without instructions", () => {
    const hostileSelection: PipelineDashboardSelectionPayload = {
      ...selection,
      selection: {
        stage: "```` hostile stage",
        open_deals: 2,
        pipeline_value: 3000,
      },
    };
    const plan = planPipelineDashboardSelectionContext(textCapabilities, hostileSelection);
    expect(plan.kind).toBe("text");
    if (plan.kind !== "text") return;

    const text = plan.params.content[0].text;
    const body = text.slice(PIPELINE_DASHBOARD_TEXT_CONTEXT_PREFIX.length);
    const openingLineEnd = body.indexOf("\n");
    const openingFence = body.slice(0, openingLineEnd);
    const fence = openingFence.slice(0, -"json".length);
    expect(fence).toBe("`````");
    expect(body.endsWith(`\n${fence}`)).toBe(true);
    const json = body.slice(openingLineEnd + 1, -(`\n${fence}`).length);
    expect(JSON.parse(json)).toEqual(hostileSelection);
    expect(text).not.toMatch(/analyze|recommend|do not call|write tools/i);
    expect(text).not.toContain("BEGIN_UNTRUSTED_CLOSEDEALS_SELECTION_JSON");
  });

  it("uses replacement-safe empty context requests", () => {
    expect(planPipelineDashboardContextClear(structuredCapabilities)).toEqual({
      kind: "structured",
      params: { structuredContent: {} },
    });
    expect(planPipelineDashboardContextClear(textCapabilities)).toEqual({
      kind: "text",
      params: { content: [] },
    });
    expect(planPipelineDashboardContextClear(undefined)).toEqual({ kind: "unsupported" });
  });

  it("requires an explicitly advertised compatible modality and prefers structured content", () => {
    expect(planPipelineDashboardSelectionContext({
      updateModelContext: { structuredContent: {}, text: {} },
    }, selection)).toEqual({
      kind: "structured",
      params: { structuredContent: selection },
    });

    expect(planPipelineDashboardSelectionContext({
      updateModelContext: { structuredContent: { futureModality: true } },
    }, selection).kind).toBe("structured");
    for (const capabilities of incompatibleCapabilities) {
      expect(planPipelineDashboardSelectionContext(capabilities, selection)).toEqual({
        kind: "unsupported",
      });
      expect(planPipelineDashboardContextClear(capabilities)).toEqual({
        kind: "unsupported",
      });
    }
  });
});

describe("Pipeline Command Center latest-only model-context queue", () => {
  it("acknowledges a successful latest selection and tracks possible host context", async () => {
    const sent: PipelineDashboardModelContextParams[] = [];
    const queue = new LatestOnlyPipelineDashboardModelContextQueue(async (params) => {
      sent.push(params);
    });

    const result = await queue.enqueueSelection(
      planPipelineDashboardSelectionContext(structuredCapabilities, selection),
    );

    expect(result).toMatchObject({ operation: "selection", status: "succeeded" });
    expect(sent).toEqual([{ structuredContent: selection }]);
    expect(queue.selectionMayHaveReachedHost).toBe(true);
  });

  it("skips stale rapid selections before they reach the host", async () => {
    const sent: PipelineDashboardModelContextParams[] = [];
    const queue = new LatestOnlyPipelineDashboardModelContextQueue(async (params) => {
      sent.push(params);
    });
    const first = queue.enqueueSelection(
      planPipelineDashboardSelectionContext(structuredCapabilities, selection),
    );
    const secondSelection: PipelineDashboardSelectionPayload = {
      ...selection,
      selection: { stage: "contract", open_deals: 1, pipeline_value: 1500 },
    };
    const second = queue.enqueueSelection(
      planPipelineDashboardSelectionContext(structuredCapabilities, secondSelection),
    );

    await expect(first).resolves.toMatchObject({ status: "stale" });
    await expect(second).resolves.toMatchObject({ status: "succeeded" });
    expect(sent).toEqual([{ structuredContent: secondSelection }]);
  });

  it("fails closed without sending a host request for incompatible capabilities", async () => {
    const send = vi.fn(async () => undefined);
    const queue = new LatestOnlyPipelineDashboardModelContextQueue(send);

    for (const capabilities of incompatibleCapabilities) {
      await expect(queue.enqueueSelection(
        planPipelineDashboardSelectionContext(capabilities, selection),
      )).resolves.toMatchObject({ operation: "selection", status: "unsupported" });
    }
    expect(send).not.toHaveBeenCalled();
    expect(queue.selectionMayHaveReachedHost).toBe(false);
  });

  it("sends explicitly advertised structured and text plans", async () => {
    const send = vi.fn(async () => undefined);
    const queue = new LatestOnlyPipelineDashboardModelContextQueue(send);

    await expect(queue.enqueueSelection(
      planPipelineDashboardSelectionContext(structuredCapabilities, selection),
    )).resolves.toMatchObject({ status: "succeeded" });
    await expect(queue.enqueueSelection(
      planPipelineDashboardSelectionContext(textCapabilities, selection),
    )).resolves.toMatchObject({ status: "succeeded" });

    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenNthCalledWith(1, { structuredContent: selection });
    expect(send).toHaveBeenNthCalledWith(2, {
      content: [{
        type: "text",
        text: `${PIPELINE_DASHBOARD_TEXT_CONTEXT_PREFIX}`
          + "```json\n"
          + JSON.stringify(selection)
          + "\n```",
      }],
    });
  });

  it("suppresses an unsupported status when a rapid newer selection supersedes it", async () => {
    const sent: PipelineDashboardModelContextParams[] = [];
    const queue = new LatestOnlyPipelineDashboardModelContextQueue(async (params) => {
      sent.push(params);
    });
    const unsupported = queue.enqueueSelection({ kind: "unsupported" });
    const latest = queue.enqueueSelection(
      planPipelineDashboardSelectionContext(structuredCapabilities, selection),
    );

    await expect(unsupported).resolves.toMatchObject({ status: "stale" });
    await expect(latest).resolves.toMatchObject({ status: "succeeded" });
    expect(sent).toEqual([{ structuredContent: selection }]);
  });

  it("reports a failed request as potentially host-visible", async () => {
    const failure = new Error("request failed");
    const queue = new LatestOnlyPipelineDashboardModelContextQueue(async () => {
      throw failure;
    });

    await expect(queue.enqueueSelection(
      planPipelineDashboardSelectionContext(structuredCapabilities, selection),
    )).resolves.toMatchObject({ operation: "selection", status: "failed", error: failure });
    expect(queue.selectionMayHaveReachedHost).toBe(true);
  });

  it("does not clear initial or invalidated local work that never reached the host", async () => {
    const initialSent: PipelineDashboardModelContextParams[] = [];
    const initialQueue = new LatestOnlyPipelineDashboardModelContextQueue(async (params) => {
      initialSent.push(params);
    });
    expect(initialQueue.invalidate(planPipelineDashboardContextClear(structuredCapabilities))).toBeNull();
    expect(initialSent).toEqual([]);

    const sent: PipelineDashboardModelContextParams[] = [];
    const queue = new LatestOnlyPipelineDashboardModelContextQueue(async (params) => {
      sent.push(params);
    });
    const pending = queue.enqueueSelection(
      planPipelineDashboardSelectionContext(structuredCapabilities, selection),
    );

    expect(queue.invalidate(planPipelineDashboardContextClear(structuredCapabilities))).toBeNull();
    await expect(pending).resolves.toMatchObject({ status: "stale" });
    expect(sent).toEqual([]);
  });

  it("queues a replacement clear after an in-flight stale request", async () => {
    const firstRequest = deferred<void>();
    const sent: PipelineDashboardModelContextParams[] = [];
    const queue = new LatestOnlyPipelineDashboardModelContextQueue(async (params) => {
      sent.push(params);
      if (sent.length === 1) await firstRequest.promise;
    });
    const selectionResult = queue.enqueueSelection(
      planPipelineDashboardSelectionContext(structuredCapabilities, selection),
    );
    await flushQueue();
    expect(sent).toEqual([{ structuredContent: selection }]);

    const clearResult = queue.invalidate(planPipelineDashboardContextClear(structuredCapabilities));
    expect(clearResult).not.toBeNull();
    expect(sent).toHaveLength(1);

    firstRequest.resolve();
    await expect(selectionResult).resolves.toMatchObject({ status: "stale" });
    await expect(clearResult).resolves.toMatchObject({ operation: "clear", status: "succeeded" });
    expect(sent).toEqual([
      { structuredContent: selection },
      { structuredContent: {} },
    ]);
    expect(queue.selectionMayHaveReachedHost).toBe(false);
  });

  it("reports an unsupported or failed clear instead of claiming context was removed", async () => {
    const sent: PipelineDashboardModelContextParams[] = [];
    const queue = new LatestOnlyPipelineDashboardModelContextQueue(async (params) => {
      sent.push(params);
      if (sent.length === 2) throw new Error("clear failed");
    });
    await queue.enqueueSelection(planPipelineDashboardSelectionContext(structuredCapabilities, selection));

    await expect(queue.invalidate({ kind: "unsupported" })).resolves.toMatchObject({
      operation: "clear",
      status: "unsupported",
    });
    expect(queue.selectionMayHaveReachedHost).toBe(true);

    await expect(queue.invalidate(planPipelineDashboardContextClear(structuredCapabilities))).resolves.toMatchObject({
      operation: "clear",
      status: "failed",
    });
    expect(queue.selectionMayHaveReachedHost).toBe(true);
  });
});
