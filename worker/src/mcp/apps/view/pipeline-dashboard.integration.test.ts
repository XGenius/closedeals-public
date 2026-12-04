/** @vitest-environment jsdom */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  McpUiHostCapabilities,
  McpUiHostContext,
  McpUiMessageRequest,
  McpUiMessageResult,
  McpUiToolResultNotification,
  McpUiUpdateModelContextRequest,
} from "@modelcontextprotocol/ext-apps";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  PIPELINE_DASHBOARD_ASK_CLAUDE_DEADLINE_MS,
  PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT,
} from "../pipelineDashboardAskClaude";

type ModelContextParams = McpUiUpdateModelContextRequest["params"];
type MessageParams = McpUiMessageRequest["params"];
type ToolResult = McpUiToolResultNotification["params"];
type UpdateHandler = (params: ModelContextParams) => Promise<unknown>;
type MessageHandler = (params: MessageParams) => Promise<McpUiMessageResult>;
type ToolHandler = () => Promise<ToolResult>;
type MockApp = {
  ontoolresult: ((params: ToolResult) => void) | undefined;
  onhostcontextchanged: ((params: McpUiHostContext) => void) | undefined;
  onerror: ((error: Error) => void) | undefined;
  getHostCapabilities: () => McpUiHostCapabilities;
  updateModelContext: (params: ModelContextParams) => Promise<unknown>;
  sendMessage: (params: MessageParams) => Promise<McpUiMessageResult>;
  connect: () => Promise<void>;
  getHostContext: () => McpUiHostContext | undefined;
  callServerTool: () => Promise<ToolResult>;
};
type MockState = {
  app: MockApp | null;
  capabilities: McpUiHostCapabilities;
  contextCalls: ModelContextParams[];
  messageCalls: MessageParams[];
  forceNextAskBlocked: boolean;
  update: UpdateHandler | null;
  message: MessageHandler | null;
  tool: ToolHandler | null;
};

const state: MockState = {
  app: null,
  capabilities: {},
  contextCalls: [],
  messageCalls: [],
  forceNextAskBlocked: false,
  update: null,
  message: null,
  tool: null,
};
vi.mock("@modelcontextprotocol/ext-apps", () => ({
  App: class {
    ontoolresult: ((params: ToolResult) => void) | undefined;
    onhostcontextchanged: ((params: McpUiHostContext) => void) | undefined;
    onerror: ((error: Error) => void) | undefined;
    constructor() { state.app = this; }
    getHostCapabilities(): McpUiHostCapabilities { return state.capabilities; }
    updateModelContext(params: ModelContextParams): Promise<unknown> {
      state.contextCalls.push(params);
      return state.update ? state.update(params) : Promise.resolve({});
    }
    sendMessage(params: MessageParams): Promise<McpUiMessageResult> {
      state.messageCalls.push(params);
      return state.message ? state.message(params) : Promise.resolve({});
    }
    connect(): Promise<void> { return Promise.resolve(); }
    getHostContext(): McpUiHostContext | undefined { return undefined; }
    callServerTool(): Promise<ToolResult> {
      return state.tool ? state.tool() : Promise.resolve({ content: [] });
    }
  },
  applyDocumentTheme: vi.fn(), applyHostStyleVariables: vi.fn(),
}));
vi.mock("../pipelineDashboardAskClaude", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../pipelineDashboardAskClaude")>();
  return {
    ...actual,
    PipelineDashboardAskClaudeGate: class extends actual.PipelineDashboardAskClaudeGate {
      async ask(
        ...args: Parameters<InstanceType<typeof actual.PipelineDashboardAskClaudeGate>["ask"]>
      ) {
        if (state.forceNextAskBlocked) {
          state.forceNextAskBlocked = false;
          return { selectionToken: args[0], status: "blocked" as const };
        }
        return super.ask(...args);
      }
    },
  };
});

const here = dirname(fileURLToPath(import.meta.url));
const markup = readFileSync(resolve(here, "pipeline-dashboard.html"), "utf8");
const dashboard = {
  status: "ok", product_key: null, generated_at: "2026-08-28T12:00:00.000Z",
  products: [], win_rate_period: { start: "2026-01-01", end: "2026-08-28" },
  totals: { open_deals: 2, pipeline_value: 300, weighted_value: 150 },
  stages: [
    { stage: "Proposal", count: 1, total_value: 200 },
    { stage: "Discovery", count: 1, total_value: 100 },
  ],
  win_rate: { percent: 10, won: 1, lost: 2 },
  stale_deals: [{ id: "deal-1", name: "Northstar", stage: "Proposal", value: 200, days_stale: 30 }],
};

function emitToolResult(data: typeof dashboard = dashboard): void {
  const app = state.app;
  if (!app?.ontoolresult) throw new Error("The app mock was not initialized.");
  app.ontoolresult({ content: [], structuredContent: data });
}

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

async function nextTask(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

async function flushMicrotasks(turns = 12): Promise<void> {
  for (let turn = 0; turn < turns; turn += 1) await Promise.resolve();
}

async function loadDashboard(): Promise<void> {
  await import("./pipeline-dashboard");
  emitToolResult();
  await nextTask();
}

function selectionButtons(): HTMLButtonElement[] {
  return Array.from(document.querySelectorAll<HTMLButtonElement>("[data-selection-control]"));
}

function activePanel(): HTMLElement {
  const panel = document.querySelector<HTMLElement>("[data-selection-panel]");
  if (!panel) throw new Error("Expected an active selection panel.");
  return panel;
}

describe("Pipeline dashboard view", () => {
  beforeEach(() => {
    vi.resetModules();
    document.documentElement.innerHTML = markup;
    state.capabilities = {
      updateModelContext: { structuredContent: {} },
      message: { text: {} },
    };
    state.contextCalls.length = 0;
    state.messageCalls.length = 0;
    state.forceNextAskBlocked = false;
    state.update = null;
    state.message = null;
    state.tool = null;
  });

  it("reveals an adjacent selection panel, then sends only the fixed Ask Claude message", async () => {
    const contextRequest = deferred<unknown>();
    state.update = () => contextRequest.promise;
    await loadDashboard();

    const button = selectionButtons()[0];
    button.click();
    const panel = activePanel();
    const askButton = panel.querySelector<HTMLButtonElement>("[data-ask-claude]");
    const status = panel.querySelector<HTMLElement>("[role=status]") as HTMLElement;

    expect(button.nextElementSibling).toBe(panel);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(button.getAttribute("aria-controls")).toBe(panel.id);
    expect(panel.querySelector(".selection-title")?.textContent).toBe("Proposal");
    expect(panel.querySelector(".selection-details")?.textContent).toContain("1 open deal");
    expect(status.hidden).toBe(true);
    expect(status.textContent).toBe("");
    expect(askButton?.hidden).toBe(true);
    expect(state.messageCalls).toHaveLength(0);

    await flushMicrotasks();
    expect(status.hidden).toBe(false);
    expect(status.textContent).toBe("Sharing this selection with Claude...");

    contextRequest.resolve({});
    await nextTask();
    expect(askButton?.hidden).toBe(false);
    expect(askButton?.disabled).toBe(false);
    expect(panel.querySelector("[role=status]")?.textContent).toBe("Selection is ready for Claude.");
    expect(state.messageCalls).toHaveLength(0);

    askButton?.click();
    await nextTask();
    expect(state.messageCalls).toEqual([{
      role: "user",
      content: [{ type: "text", text: PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT }],
    }]);
    expect(JSON.stringify(state.messageCalls[0])).not.toMatch(
      /Proposal|deal-1|closedeals_pipeline_dashboard|data_trust|BEGIN_UNTRUSTED|write tools/i,
    );
    expect(askButton?.disabled).toBe(true);
    expect(askButton?.textContent).toBe("Asked Claude");
    expect(panel.querySelector("[role=status]")?.textContent).toBe("Request sent to Claude.");
  });

  it("leaves a blocked Ask Claude result in an honest no-retry state", async () => {
    await loadDashboard();
    selectionButtons()[0].click();
    await nextTask();
    const panel = activePanel();
    const askButton = panel.querySelector<HTMLButtonElement>(
      "[data-ask-claude]",
    ) as HTMLButtonElement;
    state.forceNextAskBlocked = true;

    askButton.click();
    await nextTask();

    expect(state.messageCalls).toHaveLength(0);
    expect(askButton.disabled).toBe(true);
    expect(askButton.textContent).toBe("Reselect to retry");
    expect(panel.querySelector("[role=alert]")?.textContent).toBe(
      "No new request was sent. Check the chat for an earlier request. Reselect this item before trying again.",
    );
    expect(panel.querySelector(".selection-fallback")?.textContent).toContain(
      PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT,
    );
    expect(panel.textContent).not.toContain("Sending your request to Claude...");

    askButton.disabled = false;
    askButton.click();
    await nextTask();
    expect(state.messageCalls).toHaveLength(0);
  });

  it("uses textContent for hostile selection summaries", async () => {
    await import("./pipeline-dashboard");
    emitToolResult({
      ...dashboard,
      stages: [{ stage: "<img src=x onerror=alert(1)>", count: 1, total_value: 200 }],
    });
    await nextTask();

    selectionButtons()[0].click();
    const panel = activePanel();
    expect(panel.querySelector(".selection-title")?.textContent).toBe("<img src=x onerror=alert(1)>");
    expect(panel.querySelector("img")).toBeNull();
  });

  it("fails closed with a visible chat fallback when message.text is unavailable", async () => {
    state.capabilities = {
      updateModelContext: { structuredContent: {} },
      message: {},
    };
    await loadDashboard();

    selectionButtons()[0].click();
    await nextTask();
    const panel = activePanel();
    const askButton = panel.querySelector<HTMLButtonElement>("[data-ask-claude]");
    expect(askButton?.hidden).toBe(false);
    expect(askButton?.disabled).toBe(true);
    expect(panel.querySelector("[role=status]")?.textContent).toContain("cannot start a chat turn");
    expect(panel.querySelector(".selection-fallback")?.textContent).toContain(
      PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT,
    );

    askButton?.click();
    expect(state.messageCalls).toHaveLength(0);
  });

  it("never exposes Ask Claude when selection context is unconfirmed", async () => {
    state.update = async () => { throw new Error("timed out"); };
    await loadDashboard();

    selectionButtons()[0].click();
    await nextTask();
    const panel = activePanel();
    expect(panel.querySelector<HTMLButtonElement>("[data-ask-claude]")?.hidden).toBe(true);
    expect(panel.querySelector("[role=alert]")?.textContent).toContain(
      "Selection delivery could not be confirmed",
    );
    expect(state.messageCalls).toHaveLength(0);
  });

  it("handles a double click and an isError response without duplicate requests", async () => {
    const messageRequest = deferred<McpUiMessageResult>();
    state.message = () => messageRequest.promise;
    await loadDashboard();
    selectionButtons()[0].click();
    await nextTask();
    const panel = activePanel();
    const askButton = panel.querySelector<HTMLButtonElement>("[data-ask-claude]") as HTMLButtonElement;

    askButton.click();
    askButton.click();
    expect(state.messageCalls).toHaveLength(1);
    expect(askButton.disabled).toBe(true);

    messageRequest.resolve({ isError: true });
    await nextTask();
    expect(state.messageCalls).toHaveLength(1);
    expect(askButton.textContent).toBe("Reselect to retry");
    expect(panel.querySelector("[role=alert]")?.textContent).toContain("did not accept");
    expect(panel.querySelector(".selection-fallback")?.textContent).toContain(
      PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT,
    );
  });

  it("shows an honest non-retry state after a message transport timeout", async () => {
    state.message = async () => { throw new Error("timed out"); };
    await loadDashboard();
    selectionButtons()[0].click();
    await nextTask();
    const panel = activePanel();
    const askButton = panel.querySelector<HTMLButtonElement>("[data-ask-claude]") as HTMLButtonElement;

    askButton.click();
    await nextTask();
    expect(state.messageCalls).toHaveLength(1);
    expect(askButton.disabled).toBe(true);
    expect(askButton.textContent).toBe("Reselect to retry");
    expect(panel.querySelector("[role=alert]")?.textContent).toContain(
      "could not confirm whether Claude received the request",
    );
    expect(panel.querySelector(".selection-fallback")?.textContent).toContain(
      PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT,
    );
    expect(panel.textContent).not.toContain("timed out");
  });

  it("shows the safe non-retry state when a host message promise ignores its timeout", async () => {
    state.message = () => new Promise<McpUiMessageResult>(() => undefined);
    await loadDashboard();
    selectionButtons()[0].click();
    await nextTask();
    const panel = activePanel();
    const askButton = panel.querySelector<HTMLButtonElement>("[data-ask-claude]") as HTMLButtonElement;

    vi.useFakeTimers();
    try {
      askButton.click();
      await vi.advanceTimersByTimeAsync(PIPELINE_DASHBOARD_ASK_CLAUDE_DEADLINE_MS);
      await flushMicrotasks();

      expect(askButton.disabled).toBe(true);
      expect(askButton.textContent).toBe("Reselect to retry");
      expect(panel.querySelector("[role=alert]")?.textContent).toContain(
        "could not confirm whether Claude received the request",
      );
      expect(panel.querySelector(".selection-fallback")?.textContent).toContain(
        PIPELINE_DASHBOARD_ASK_CLAUDE_TEXT,
      );
      expect(panel.textContent).not.toContain("deadline elapsed");
    } finally {
      vi.useRealTimers();
    }
  });

  it("releases the model-context queue after a never-settling Ask Claude request", async () => {
    state.message = () => new Promise<McpUiMessageResult>(() => undefined);
    await loadDashboard();
    const buttons = selectionButtons();
    buttons[0].click();
    await nextTask();
    const askButton = activePanel().querySelector<HTMLButtonElement>(
      "[data-ask-claude]",
    ) as HTMLButtonElement;

    vi.useFakeTimers();
    try {
      askButton.click();
      buttons[1].click();
      const replacementPanel = activePanel();
      await flushMicrotasks();

      expect(state.contextCalls).toHaveLength(1);
      expect(replacementPanel.querySelector("[role=status]")?.textContent).toBe(
        "Sharing this selection with Claude...",
      );

      await vi.advanceTimersByTimeAsync(PIPELINE_DASHBOARD_ASK_CLAUDE_DEADLINE_MS);
      await flushMicrotasks();

      expect(state.messageCalls).toHaveLength(1);
      expect(state.contextCalls).toHaveLength(2);
      expect(replacementPanel.querySelector("[role=status]")?.textContent).toBe(
        "Selection is ready for Claude.",
      );
      expect(replacementPanel.querySelector<HTMLButtonElement>(
        "[data-ask-claude]",
      )?.disabled).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps only the latest rapid selection actionable", async () => {
    const firstRequest = deferred<unknown>();
    const secondRequest = deferred<unknown>();
    state.update = (params) => {
      const selected = params.structuredContent as { selection?: { stage?: string } } | undefined;
      return selected?.selection?.stage === "Proposal" ? firstRequest.promise : secondRequest.promise;
    };
    await loadDashboard();
    const buttons = selectionButtons();

    buttons[0].click();
    await nextTask();
    buttons[1].click();
    const latestPanel = activePanel();
    expect(latestPanel.querySelector(".selection-title")?.textContent).toBe("Discovery");
    expect(document.querySelectorAll("[data-selection-panel]")).toHaveLength(1);
    expect(buttons[0].getAttribute("aria-pressed")).toBe("false");
    expect(buttons[1].getAttribute("aria-pressed")).toBe("true");
    expect(state.contextCalls).toHaveLength(1);

    firstRequest.resolve({});
    await nextTask();
    expect(state.contextCalls).toHaveLength(2);
    expect(latestPanel.querySelector<HTMLButtonElement>("[data-ask-claude]")?.hidden).toBe(true);

    secondRequest.resolve({});
    await nextTask();
    expect(latestPanel.querySelector<HTMLButtonElement>("[data-ask-claude]")?.disabled).toBe(false);
    expect(latestPanel.querySelector(".selection-title")?.textContent).toBe("Discovery");
  });

  it("invalidates the panel and ignores a stale message promise during refresh", async () => {
    const messageRequest = deferred<McpUiMessageResult>();
    state.message = () => messageRequest.promise;
    state.tool = () => Promise.resolve({ content: [], structuredContent: dashboard });
    await loadDashboard();
    selectionButtons()[0].click();
    await nextTask();
    const askButton = activePanel().querySelector<HTMLButtonElement>("[data-ask-claude]") as HTMLButtonElement;
    askButton.click();
    const clearButton = activePanel().querySelector<HTMLButtonElement>(
      "[data-clear-selection]",
    ) as HTMLButtonElement;
    clearButton.focus();
    expect(document.activeElement).toBe(clearButton);

    const refreshButton = document.querySelector("#refresh") as HTMLButtonElement;
    refreshButton.click();
    expect(document.querySelector("[data-selection-panel]")).toBeNull();
    expect(refreshButton.disabled).toBe(true);
    await nextTask();
    expect(refreshButton.disabled).toBe(false);
    expect(document.activeElement).toBe(refreshButton);
    expect(state.contextCalls).toHaveLength(1);
    messageRequest.resolve({});
    await nextTask();

    expect(document.querySelector("[data-selection-panel]")).toBeNull();
    expect(document.querySelector("#refresh-feedback")?.textContent).toBe("Pipeline data refreshed.");
    expect(state.messageCalls).toHaveLength(1);
    expect(state.contextCalls.at(-1)).toEqual({ structuredContent: {} });
    expect((document.querySelector("#refresh") as HTMLButtonElement).disabled).toBe(false);
    expect(document.activeElement).toBe(refreshButton);
  });

  it("moves focus to Refresh when an incoming result rerenders a focused selection", async () => {
    await loadDashboard();
    const origin = selectionButtons()[0];
    origin.click();
    await nextTask();
    const askButton = activePanel().querySelector<HTMLButtonElement>(
      "[data-ask-claude]",
    ) as HTMLButtonElement;
    askButton.focus();

    emitToolResult();
    await nextTask();

    expect(document.querySelector("[data-selection-panel]")).toBeNull();
    expect(origin.isConnected).toBe(false);
    expect(document.activeElement).toBe(document.querySelector("#refresh"));
  });

  it("returns focus to the originating control when an app error removes the panel", async () => {
    await loadDashboard();
    const origin = selectionButtons()[0];
    origin.click();
    await nextTask();
    const clearButton = activePanel().querySelector<HTMLButtonElement>(
      "[data-clear-selection]",
    ) as HTMLButtonElement;
    clearButton.focus();

    state.app?.onerror?.(new Error("sensitive host transport detail"));
    await nextTask();

    expect(document.querySelector("[data-selection-panel]")).toBeNull();
    expect(origin.isConnected).toBe(true);
    expect(document.activeElement).toBe(origin);
    expect(document.querySelector("#error")?.textContent).toContain(
      "The dashboard connection encountered an issue.",
    );
    expect(document.body.textContent).not.toContain("sensitive host transport detail");
  });

  it("clears the selected panel and host context from the adjacent action", async () => {
    await loadDashboard();
    const button = selectionButtons()[0];
    button.click();
    await nextTask();
    const clearButton = activePanel().querySelector<HTMLButtonElement>("[data-clear-selection]") as HTMLButtonElement;
    clearButton.click();
    await nextTask();

    expect(document.querySelector("[data-selection-panel]")).toBeNull();
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.hasAttribute("aria-controls")).toBe(false);
    expect(document.activeElement).toBe(button);
    expect(state.contextCalls.at(-1)).toEqual({ structuredContent: {} });
    expect(document.querySelector("#selection-feedback")?.textContent).toBe("Selection cleared.");
  });

  it("does not let a late clear success overwrite a newer pending selection", async () => {
    const clearRequest = deferred<unknown>();
    const replacementRequest = deferred<unknown>();
    state.update = (params: ModelContextParams) => {
      const structuredContent = params.structuredContent as {
        selection?: { stage?: string };
      } | undefined;
      if (structuredContent?.selection?.stage === "Proposal") return Promise.resolve({});
      if (structuredContent?.selection?.stage === "Discovery") return replacementRequest.promise;
      return clearRequest.promise;
    };
    await loadDashboard();
    const buttons = selectionButtons();

    buttons[0].click();
    await nextTask();
    const clearButton = activePanel().querySelector<HTMLButtonElement>(
      "[data-clear-selection]",
    ) as HTMLButtonElement;
    clearButton.click();
    await nextTask();
    expect(state.contextCalls.at(-1)).toEqual({ structuredContent: {} });

    buttons[1].click();
    const replacementPanel = activePanel();
    expect(buttons[1].nextElementSibling).toBe(replacementPanel);
    expect(replacementPanel.querySelector(".selection-title")?.textContent).toBe("Discovery");
    await flushMicrotasks();
    expect(replacementPanel.querySelector("[role=status]")?.textContent).toBe(
      "Sharing this selection with Claude...",
    );
    expect(state.contextCalls).toHaveLength(2);

    clearRequest.resolve({});
    await nextTask();
    expect(state.contextCalls).toHaveLength(3);
    expect(replacementPanel.querySelector("[role=status]")?.textContent).toBe(
      "Sharing this selection with Claude...",
    );
    expect(document.querySelector("#selection-feedback")?.textContent).toBe("");
    expect((document.querySelector("#selection-feedback") as HTMLElement).hidden).toBe(true);

    replacementRequest.resolve({});
    await nextTask();
    expect(replacementPanel.querySelector("[role=status]")?.textContent).toBe(
      "Selection is ready for Claude.",
    );
  });

  it("keeps an honest late clear failure visible until a newer selection succeeds", async () => {
    const clearRequest = deferred<unknown>();
    const replacementRequest = deferred<unknown>();
    state.update = (params: ModelContextParams) => {
      const structuredContent = params.structuredContent as {
        selection?: { stage?: string };
      } | undefined;
      if (structuredContent?.selection?.stage === "Proposal") return Promise.resolve({});
      if (structuredContent?.selection?.stage === "Discovery") return replacementRequest.promise;
      return clearRequest.promise;
    };
    await loadDashboard();
    const buttons = selectionButtons();

    buttons[0].click();
    await nextTask();
    const clearButton = activePanel().querySelector<HTMLButtonElement>(
      "[data-clear-selection]",
    ) as HTMLButtonElement;
    clearButton.click();
    await nextTask();
    buttons[1].click();
    const replacementPanel = activePanel();

    clearRequest.reject(new Error("clear failed"));
    await nextTask();
    const selectionError = document.querySelector("#selection-error") as HTMLElement;
    expect(selectionError.textContent).toContain("could not be cleared");
    expect(selectionError.hidden).toBe(false);
    expect(replacementPanel.querySelector("[role=status]")?.textContent).toBe(
      "Sharing this selection with Claude...",
    );

    replacementRequest.resolve({});
    await nextTask();
    expect(selectionError.textContent).toBe("");
    expect(selectionError.hidden).toBe(true);
    expect(replacementPanel.querySelector("[role=status]")?.textContent).toBe(
      "Selection is ready for Claude.",
    );
  });

  it("reports a failed replacement clear without overwriting refresh feedback", async () => {
    const selectionRequest = deferred<unknown>();
    const clearRequest = deferred<unknown>();
    state.update = (params: ModelContextParams) => {
      const structuredContent = params.structuredContent;
      if (structuredContent && typeof structuredContent === "object" && "source" in structuredContent) {
        return selectionRequest.promise;
      }
      return clearRequest.promise;
    };
    state.tool = () => Promise.resolve({ content: [], structuredContent: dashboard });
    await loadDashboard();
    selectionButtons()[0].click();
    await nextTask();

    (document.querySelector("#refresh") as HTMLButtonElement).click();
    await nextTask();
    expect(document.querySelector("[data-selection-panel]")).toBeNull();
    expect(state.contextCalls).toHaveLength(1);

    selectionRequest.reject(new Error("timed out"));
    await nextTask();
    expect(state.contextCalls).toHaveLength(2);
    expect(state.contextCalls[1]).toEqual({ structuredContent: {} });
    clearRequest.reject(new Error("clear failed"));
    await nextTask();
    expect(document.querySelector("#selection-error")?.textContent).toContain("could not be cleared");
    expect(document.querySelector("#selection-error")?.getAttribute("role")).toBe("alert");
    expect(document.querySelector("#selection-error")?.getAttribute("aria-live")).toBe("assertive");
    expect(document.querySelector("#refresh-feedback")?.textContent).toBe("Pipeline data refreshed.");
  });

  it("announces successful user refresh separately and re-enables controls", async () => {
    await loadDashboard();
    state.tool = () => Promise.resolve({ content: [], structuredContent: dashboard });
    (document.querySelector("#refresh") as HTMLButtonElement).click();
    await nextTask();
    expect(document.querySelector("#refresh-feedback")?.textContent).toBe("Pipeline data refreshed.");
    expect(document.querySelector("#refresh-feedback")?.getAttribute("role")).toBe("status");
    expect(document.querySelector("#refresh-feedback")?.getAttribute("aria-live")).toBe("polite");
    expect((document.querySelector("#selection-error") as HTMLElement).hidden).toBe(true);
    expect((document.querySelector("#refresh") as HTMLButtonElement).disabled).toBe(false);
    expect((document.querySelector("#product-filter") as HTMLSelectElement).disabled).toBe(false);
    expect(selectionButtons()[0].disabled).toBe(false);
  });
});
