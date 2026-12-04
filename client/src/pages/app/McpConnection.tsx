import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Key,
  Copy,
  Check,
  Trash2,
  Loader2,
  Shield,
  Terminal,
  Plug,
  MousePointerClick,
  ShieldCheck,
  MessageSquare,
} from "lucide-react";
import { mcpApi, type McpTokenResponse } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../../components/ui/tabs";
import { cn } from "../../lib/utils";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      onClick={handleCopy}
      className="text-dim hover:text-foreground transition-colors p-1"
      title="Copy"
    >
      {copied ? (
        <Check className="h-4 w-4 text-primary" />
      ) : (
        <Copy className="h-4 w-4" />
      )}
    </button>
  );
}

type Step = {
  icon: typeof Plug;
  title: string;
  description: (mcpUrl: string) => JSX.Element;
};

function UrlBox({ url }: { url: string }) {
  return (
    <span className="flex items-center gap-2 mt-1.5 rounded-lg bg-secondary px-3 py-2">
      <Terminal className="h-3.5 w-3.5 text-dim shrink-0" />
      <code className="text-xs font-mono text-foreground flex-1 truncate">{url}</code>
      <CopyButton text={url} />
    </span>
  );
}

function PromptBox({ text }: { text: string }) {
  return (
    <span className="flex items-center gap-2 rounded-lg bg-secondary px-3 py-2">
      <MessageSquare className="h-3.5 w-3.5 text-dim shrink-0" />
      <code className="text-xs font-mono text-foreground flex-1">{text}</code>
      <CopyButton text={text} />
    </span>
  );
}

/** ChatGPT and Codex use the official connection, which lives at ?surface=openai. */
function openaiUrl(mcpUrl: string): string {
  const url = new URL(mcpUrl, window.location.origin);
  url.searchParams.set("surface", "openai");
  return url.toString();
}

const CODEX_STEPS: Step[] = [
  {
    icon: Plug,
    title: "Add the MCP server",
    description: (mcpUrl: string) => {
      const url = openaiUrl(mcpUrl);
      const command = `codex mcp add closedeals --url ${url}`;
      return (
        <>
          <p className="mb-2">
            In your terminal, add CloseDeals to Codex as a remote MCP server:
          </p>
          <UrlBox url={command} />
          <p className="mt-2 text-xs">
            Prefer to edit settings by hand? Add a server named{" "}
            <strong className="text-foreground">closedeals</strong> with this URL:
          </p>
          <UrlBox url={url} />
        </>
      );
    },
  },
  {
    icon: MousePointerClick,
    title: "Connect Your Account",
    description: () => (
      <>
        <p className="mb-2">Sign in to CloseDeals and approve access:</p>
        <UrlBox url="codex mcp login closedeals" />
      </>
    ),
  },
  {
    icon: MessageSquare,
    title: "Start Using CloseDeals",
    description: () => (
      <>
        <p className="mb-2">Start a new Codex session and ask:</p>
        <PromptBox text="Let's setup my CloseDeals integration." />
      </>
    ),
  },
];

const CHATGPT_STEPS: Step[] = [
  {
    icon: Plug,
    title: "Add the Connector",
    description: (mcpUrl: string) => (
      <>
        <p className="mb-2">
          In ChatGPT, go to{" "}
          <strong className="text-foreground">Settings &gt; Connectors</strong> and
          create a custom connector. If you do not see the option, turn on{" "}
          <strong className="text-foreground">Developer mode</strong> under Advanced
          first.
        </p>
        <ul className="space-y-1.5 text-sm">
          <li>
            Name it <strong className="text-foreground">CloseDeals</strong>
          </li>
          <li>
            Enter this MCP server URL:
            <UrlBox url={openaiUrl(mcpUrl)} />
          </li>
          <li>
            Choose <strong className="text-foreground">OAuth</strong> for authentication.
          </li>
        </ul>
      </>
    ),
  },
  {
    icon: MousePointerClick,
    title: "Connect Your Account",
    description: () => (
      <p>
        Click <strong className="text-foreground">"Connect"</strong>, sign in to
        your CloseDeals account, and approve access.
      </p>
    ),
  },
  {
    icon: MessageSquare,
    title: "Start Using CloseDeals",
    description: () => (
      <>
        <p className="mb-2">
          Start a new chat, add the CloseDeals connector from the tools menu, and ask:
        </p>
        <PromptBox text="Let's setup my CloseDeals integration." />
      </>
    ),
  },
];

const CLAUDE_STEPS: Step[] = [
  {
    icon: Plug,
    title: "Add the Connector",
    description: (mcpUrl: string) => (
      <>
        <p className="mb-2">
          In Claude, go to{" "}
          <strong className="text-foreground">Customize &gt; Connectors</strong>{" "}
          and click the <strong className="text-foreground">+</strong> to add a custom connector.
        </p>
        <ul className="space-y-1.5 text-sm">
          <li>
            Name it <strong className="text-foreground">CloseDeals</strong>
          </li>
          <li>
            Enter this Remote MCP server URL:
            <span className="flex items-center gap-2 mt-1.5 rounded-lg bg-secondary px-3 py-2">
              <Terminal className="h-3.5 w-3.5 text-dim shrink-0" />
              <code className="text-xs font-mono text-foreground flex-1 truncate">
                {mcpUrl}
              </code>
              <CopyButton text={mcpUrl} />
            </span>
          </li>
        </ul>
      </>
    ),
  },
  {
    icon: MousePointerClick,
    title: "Connect Your Account",
    description: () => (
      <p>
        Click the <strong className="text-foreground">"Connect"</strong> button
        in the right-hand pane and authorize your CloseDeals account.
      </p>
    ),
  },
  {
    icon: ShieldCheck,
    title: "Set Permissions",
    description: () => (
      <p>
        Select your new CloseDeals connector in the middle pane, then choose{" "}
        <strong className="text-foreground">"Always Allow"</strong> from the
        Tool permissions drop-down in the right-hand pane.
      </p>
    ),
  },
  {
    icon: MessageSquare,
    title: "Start Using CloseDeals",
    description: (mcpUrl: string) => (
      <>
        <p className="mb-2">Return to Claude and start a new session with:</p>
        <span className="flex items-center gap-2 rounded-lg bg-secondary px-3 py-2">
          <MessageSquare className="h-3.5 w-3.5 text-dim shrink-0" />
          <code className="text-xs font-mono text-foreground flex-1">
            Let's setup my CloseDeals integration.
          </code>
          <CopyButton text="Let's setup my CloseDeals integration." />
        </span>
      </>
    ),
  },
];

const ASSISTANTS = [
  { id: "claude", label: "Claude", steps: CLAUDE_STEPS },
  { id: "codex", label: "Codex", steps: CODEX_STEPS },
  { id: "chatgpt", label: "ChatGPT", steps: CHATGPT_STEPS },
] as const;

export default function McpConnection() {
  const queryClient = useQueryClient();
  const [newToken, setNewToken] = useState<string | null>(null);
  const [showRevokeConfirm, setShowRevokeConfirm] = useState(false);

  const { data: status, isLoading } = useQuery({
    queryKey: ["mcp-status"],
    queryFn: mcpApi.status,
  });

  const generateMutation = useMutation({
    mutationFn: mcpApi.generateToken,
    onSuccess: (data: McpTokenResponse) => {
      setNewToken(data.token);
      queryClient.invalidateQueries({ queryKey: ["mcp-status"] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: mcpApi.revokeToken,
    onSuccess: () => {
      setShowRevokeConfirm(false);
      setNewToken(null);
      queryClient.invalidateQueries({ queryKey: ["mcp-status"] });
    },
  });

  const mcpUrl = status?.mcp_server_url
    ? status.mcp_server_url.startsWith("http")
      ? status.mcp_server_url
      : `${window.location.origin}${status.mcp_server_url}`
    : `${window.location.origin}/mcp`;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black tracking-tight">AI Assistant Connector</h1>
        <p className="text-sm text-muted-foreground">
          Connect CloseDeals to Claude, Codex, or ChatGPT.
        </p>
      </div>

      <Tabs defaultValue="claude" className="mb-10">
        <TabsList className="mb-4">
          {ASSISTANTS.map((assistant) => (
            <TabsTrigger key={assistant.id} value={assistant.id}>
              {assistant.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {ASSISTANTS.map((assistant) => (
          <TabsContent key={assistant.id} value={assistant.id} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Connect CloseDeals to {assistant.label} in {assistant.steps.length} easy steps.
            </p>
            {assistant.steps.map((step, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-border bg-card p-6"
              >
                <div className="flex items-start gap-4">
                  <div className="flex items-center justify-center h-10 w-10 rounded-xl bg-primary/10 shrink-0">
                    <span className="text-primary font-bold font-mono text-lg">
                      {idx + 1}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <step.icon className="h-4 w-4 text-primary" />
                      <h2 className="text-sm font-semibold">{step.title}</h2>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {step.description(mcpUrl)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </TabsContent>
        ))}
      </Tabs>

      {/* Direct API access (collapsed) */}
      <details className="rounded-2xl border border-border bg-card">
        <summary className="px-6 py-4 cursor-pointer text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors">
          Use with any other AI tools and MCP clients
        </summary>
        <div className="px-6 pb-6">
          <p className="text-sm text-muted-foreground mb-4">
            Generate a bearer token to connect CloseDeals from Claude Desktop, Cursor, Windsurf, or any MCP-compatible client.
          </p>

          {/* Token actions */}
          {!status?.has_token ? (
            <Button
              onClick={() => generateMutation.mutate()}
              disabled={generateMutation.isPending}
              className="glow"
              size="sm"
            >
              {generateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Key className="h-4 w-4 mr-2" />
              )}
              Generate Token
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button
                onClick={() => generateMutation.mutate()}
                disabled={generateMutation.isPending}
                size="sm"
                className="glow"
              >
                {generateMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                ) : (
                  <Key className="h-3.5 w-3.5 mr-1.5" />
                )}
                Regenerate
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowRevokeConfirm(true)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                Revoke
              </Button>
              <Badge variant={status?.has_token ? "success" : "outline"} className="ml-auto">
                {status?.has_token ? "Active" : "Inactive"}
              </Badge>
            </div>
          )}

          {/* Newly generated token */}
          {newToken && (
            <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <div className="flex items-center gap-2 mb-2">
                <Shield className="h-4 w-4 text-primary" />
                <p className="text-sm font-medium text-primary">Your Token</p>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-background px-3 py-2 mb-2">
                <code className="text-xs font-mono text-foreground flex-1 break-all">
                  {newToken}
                </code>
                <CopyButton text={newToken} />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Copy this now - it will not be shown again.
              </p>
            </div>
          )}
        </div>
      </details>

      {/* Revoke confirm */}
      <Dialog open={showRevokeConfirm} onOpenChange={setShowRevokeConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke Token?</DialogTitle>
            <DialogDescription>
              Any clients using this token will lose access immediately.
              You will need to generate a new token.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setShowRevokeConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => revokeMutation.mutate()}
              disabled={revokeMutation.isPending}
            >
              {revokeMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              )}
              Revoke Token
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
