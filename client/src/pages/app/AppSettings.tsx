import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRoute } from "wouter";
import {
  Loader2,
  Trash2,
  Plus,
  Sliders,
  Ban,
  Webhook,
  Copy,
  Check,
  RefreshCw,
  Users,
  Mail,
} from "lucide-react";
import {
  settingsApi,
  exclusionsApi,
  inboundApi,
  type UserSettings,
  type EmailExclusion,
  type InboundToken,
  type InboundQueueItem,
} from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Separator } from "../../components/ui/separator";
import { Badge } from "../../components/ui/badge";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "../../components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../../components/ui/dialog";
import { cn } from "../../lib/utils";
import { Link } from "wouter";

type TabId = "general" | "exclusions" | "webhooks";

const tabs: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: "general", label: "General", icon: Sliders },
  { id: "exclusions", label: "Email Exclusions", icon: Ban },
  { id: "webhooks", label: "Webhooks", icon: Webhook },
];

const COMMON_TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Toronto",
  "America/Vancouver",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Amsterdam",
  "Europe/Zurich",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Pacific/Auckland",
];

// ============================================================================
// General Tab
// ============================================================================

function GeneralTab() {
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: settingsApi.get,
  });

  const updateMutation = useMutation({
    mutationFn: (data: Partial<UserSettings>) => settingsApi.update(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
  });

  const [timezone, setTimezone] = useState("");
  const [coldThreshold, setColdThreshold] = useState("14");
  const [staleThreshold, setStaleThreshold] = useState("14");
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (settings && !initialized) {
      setTimezone(settings.timezone || "America/Los_Angeles");
      setColdThreshold(String(settings.coldThresholdDays ?? 14));
      setStaleThreshold(String(settings.staleDealThresholdDays ?? 14));
      setInitialized(true);
    }
  }, [settings, initialized]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-lg font-semibold">General Settings</h3>
        <p className="text-sm text-muted-foreground">
          Configure your CloseDeals workspace preferences.
        </p>
      </div>

      <Separator />

      <div className="space-y-6 max-w-md">
        {/* Timezone */}
        <div className="space-y-2">
          <Label htmlFor="timezone">Timezone</Label>
          <Select value={timezone} onValueChange={setTimezone}>
            <SelectTrigger id="timezone">
              <SelectValue placeholder="Select timezone" />
            </SelectTrigger>
            <SelectContent>
              {COMMON_TIMEZONES.map((tz) => (
                <SelectItem key={tz} value={tz}>
                  {tz.replace(/_/g, " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Used for morning briefs and scheduled tasks.
          </p>
        </div>

        {/* Cold contact threshold */}
        <div className="space-y-2">
          <Label htmlFor="cold-threshold">Cold Contact Threshold (days)</Label>
          <Input
            id="cold-threshold"
            type="number"
            min="1"
            max="365"
            value={coldThreshold}
            onChange={(e) => setColdThreshold(e.target.value)}
            className="w-32"
          />
          <p className="text-xs text-muted-foreground">
            Contacts with no activity for this many days are flagged as cold.
          </p>
        </div>

        {/* Stale deal threshold */}
        <div className="space-y-2">
          <Label htmlFor="stale-threshold">Stale Deal Threshold (days)</Label>
          <Input
            id="stale-threshold"
            type="number"
            min="1"
            max="365"
            value={staleThreshold}
            onChange={(e) => setStaleThreshold(e.target.value)}
            className="w-32"
          />
          <p className="text-xs text-muted-foreground">
            Open deals with no activity for this many days are flagged as stale.
          </p>
        </div>

        <Button
          onClick={() =>
            updateMutation.mutate({
              timezone,
              coldThresholdDays: parseInt(coldThreshold, 10) || 14,
              staleDealThresholdDays: parseInt(staleThreshold, 10) || 14,
            } as Partial<UserSettings>)
          }
          disabled={updateMutation.isPending}
          className="glow"
        >
          {updateMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : null}
          Save Settings
        </Button>
      </div>
    </div>
  );
}

// ============================================================================
// Email Exclusions Tab
// ============================================================================

function ExclusionsTab() {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [newDomain, setNewDomain] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newReason, setNewReason] = useState("");

  const { data: exclusions, isLoading } = useQuery({
    queryKey: ["exclusions"],
    queryFn: exclusionsApi.list,
  });

  const addMutation = useMutation({
    mutationFn: (data: { domain?: string; email?: string; reason?: string }) =>
      exclusionsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exclusions"] });
      setShowAdd(false);
      setNewDomain("");
      setNewEmail("");
      setNewReason("");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => exclusionsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exclusions"] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Email Exclusions</h3>
          <p className="text-sm text-muted-foreground">
            Domains and addresses excluded from contact tracking.
          </p>
        </div>
        <Button onClick={() => setShowAdd(true)} size="sm" className="glow">
          <Plus className="h-4 w-4 mr-1" />
          Add Exclusion
        </Button>
      </div>

      <Separator />

      {!exclusions || exclusions.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <Ban className="h-8 w-8 text-dim mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">
            No exclusions configured. Add domains or email addresses to exclude
            from contact tracking.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {exclusions.map((exc: EmailExclusion) => (
            <div
              key={exc.id}
              className="flex items-center justify-between p-3 rounded-lg border border-border bg-card"
            >
              <div className="flex items-center gap-3">
                <Ban className="h-4 w-4 text-dim shrink-0" />
                <div>
                  <span className="font-mono text-sm">
                    {exc.domain ? `*@${exc.domain}` : exc.email}
                  </span>
                  {exc.reason && (
                    <span className="text-xs text-muted-foreground ml-2">
                      ({exc.reason})
                    </span>
                  )}
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => deleteMutation.mutate(exc.id)}
                disabled={deleteMutation.isPending}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Email Exclusion</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="exc-domain">Domain (e.g. company.com)</Label>
              <Input
                id="exc-domain"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="exc-email">Or specific email address</Label>
              <Input
                id="exc-email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="noreply@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="exc-reason">Reason (optional)</Label>
              <Input
                id="exc-reason"
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                placeholder="Internal, newsletter, etc."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                addMutation.mutate({
                  domain: newDomain || undefined,
                  email: newEmail || undefined,
                  reason: newReason || undefined,
                });
              }}
              disabled={addMutation.isPending || (!newDomain && !newEmail)}
              className="glow"
            >
              {addMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================================
// Webhooks Tab
// ============================================================================

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for insecure contexts
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <Button variant="ghost" size="sm" onClick={handleCopy} className="h-7 w-7 p-0">
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-400" />
      ) : (
        <Copy className="h-3.5 w-3.5 text-muted-foreground" />
      )}
    </Button>
  );
}

function statusBadge(status: string) {
  switch (status) {
    case "completed":
      return <Badge variant="success">Completed</Badge>;
    case "pending":
      return <Badge variant="outline">Pending</Badge>;
    case "processing":
      return <Badge variant="default">Processing</Badge>;
    case "failed":
      return <Badge variant="destructive">Failed</Badge>;
    case "skipped":
      return <Badge variant="secondary">Skipped</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return "--";
  const d = new Date(dateStr);
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function WebhooksTab() {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [createdToken, setCreatedToken] = useState<{ token: string; webhook_url: string; label: string } | null>(
    null
  );

  const { data: tokens, isLoading: tokensLoading } = useQuery({
    queryKey: ["inbound-tokens"],
    queryFn: inboundApi.listTokens,
  });

  const { data: queueItems, isLoading: queueLoading } = useQuery({
    queryKey: ["inbound-queue"],
    queryFn: () => inboundApi.listQueue(30),
  });

  const createMutation = useMutation({
    mutationFn: (label: string) => inboundApi.createToken(label),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["inbound-tokens"] });
      const sourceParam = encodeURIComponent(newLabel.trim().toLowerCase().replace(/\s+/g, '_'));
      setCreatedToken({ token: data.token, webhook_url: `${data.webhook_url}?source=${sourceParam}`, label: newLabel.trim() });
      setNewLabel("");
      setShowCreate(false);
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => inboundApi.revokeToken(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inbound-tokens"] });
    },
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => inboundApi.retryItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inbound-queue"] });
    },
  });

  return (
    <div className="space-y-8">
      {/* Token Management */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold">Inbound Webhook Tokens</h3>
            <p className="text-sm text-muted-foreground">
              Create tokens for external platforms to send data to CloseDeals.
            </p>
          </div>
          <Button onClick={() => setShowCreate(true)} size="sm" className="glow">
            <Plus className="h-4 w-4 mr-1" />
            Create Token
          </Button>
        </div>

        <Separator />

        {tokensLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !tokens || tokens.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <Webhook className="h-8 w-8 text-dim mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              No webhook tokens created yet. Create a token to start receiving data
              from external platforms.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {tokens.map((t: InboundToken) => (
              <div
                key={t.id}
                className="flex items-center justify-between p-3 rounded-lg border border-border bg-card"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Webhook className="h-4 w-4 text-dim shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{t.label}</span>
                        {t.is_active ? (
                          <Badge variant="success">Active</Badge>
                        ) : (
                          <Badge variant="destructive">Revoked</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground shrink-0">
                        <span>Requests: {t.request_count}</span>
                        <span>Last used: {formatDate(t.last_used_at)}</span>
                      </div>
                    </div>
                    <div className="mt-1">
                      <span className="font-mono text-xs text-muted-foreground break-all">
                        {t.webhook_url}
                      </span>
                    </div>
                  </div>
                </div>
                {t.is_active && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => revokeMutation.mutate(t.id)}
                    disabled={revokeMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Queue Items */}
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-semibold">Recent Queue Items</h3>
          <p className="text-sm text-muted-foreground">
            Recent inbound payloads and their processing status.
          </p>
        </div>

        <Separator />

        {queueLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !queueItems || queueItems.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-6 text-center">
            <p className="text-sm text-muted-foreground">
              No inbound items yet. Once external platforms start sending data, items will appear
              here.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {queueItems.map((item: InboundQueueItem) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-3 rounded-lg border border-border bg-card"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      {item.source}
                    </span>
                    {statusBadge(item.status)}
                    {item.retry_count > 0 && (
                      <span className="text-xs text-muted-foreground">
                        (retry {item.retry_count})
                      </span>
                    )}
                  </div>
                  {item.processing_notes && (
                    <p className="text-xs text-muted-foreground mt-1 truncate max-w-lg">
                      {item.processing_notes}
                    </p>
                  )}
                  {item.error_message && (
                    <p className="text-xs text-destructive mt-1 truncate max-w-lg">
                      {item.error_message}
                    </p>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {formatDate(item.created_at)}
                  </span>
                </div>
                {item.status === "failed" && item.retry_count < 3 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => retryMutation.mutate(item.id)}
                    disabled={retryMutation.isPending}
                  >
                    <RefreshCw className="h-4 w-4 text-muted-foreground" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Token Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Webhook Token</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="token-label">Label</Label>
              <Input
                id="token-label"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="e.g. Facebook Ads, Typeform Contact Form"
              />
              <p className="text-xs text-muted-foreground">
                A descriptive name to identify this token's source.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createMutation.mutate(newLabel)}
              disabled={createMutation.isPending || !newLabel.trim()}
              className="glow"
            >
              {createMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Token Created Success Dialog */}
      <Dialog
        open={!!createdToken}
        onOpenChange={(open) => {
          if (!open) setCreatedToken(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Token Created</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-card/50 p-4">
              <p className="text-xs text-muted-foreground mb-2">Webhook URL</p>
              <div className="flex items-center gap-2">
                <code className="font-mono text-sm break-all flex-1">
                  {createdToken?.webhook_url}
                </code>
                {createdToken && <CopyButton text={createdToken.webhook_url} />}
              </div>
            </div>
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
              <p className="text-xs text-amber-400 font-medium mb-1">
                Store this securely -- it cannot be retrieved again
              </p>
              <div className="flex items-center gap-2">
                <code className="font-mono text-xs break-all flex-1">
                  {createdToken?.token}
                </code>
                {createdToken && <CopyButton text={createdToken.token} />}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Configure your external platform to POST JSON to the webhook URL above.
              The <code className="font-mono">?source={createdToken?.label?.toLowerCase().replace(/\s+/g, '_')}</code> tag
              is already set based on the name you chose. You can change it to use one universal webhook,
              or create multiple webhooks if you want to revoke access per-platform.
            </p>
          </div>
          <DialogFooter>
            <Button onClick={() => setCreatedToken(null)} className="glow">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ============================================================================
// Main Settings Page
// ============================================================================

export default function AppSettings() {
  const [, params] = useRoute("/settings/:tab");
  const requestedTab = (params?.tab as TabId) || "general";

  const visibleTabs = tabs;
  const activeTab: TabId = requestedTab;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-black tracking-tight mb-1">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure your CloseDeals workspace.
        </p>
      </div>

      <div className="flex gap-8">
        {/* Sidebar */}
        <nav className="w-48 flex-shrink-0">
          <div className="space-y-1">
            {visibleTabs.map((tab) => (
              <Link key={tab.id} href={`/settings/${tab.id}`}>
                <button
                  className={cn(
                    "w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-left transition-colors",
                    activeTab === tab.id
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  )}
                >
                  <tab.icon className="h-4 w-4" />
                  {tab.label}
                </button>
              </Link>
            ))}
          </div>
        </nav>

        {/* Content */}
        <div className="flex-1 max-w-2xl">
          {activeTab === "general" && <GeneralTab />}
          {activeTab === "exclusions" && <ExclusionsTab />}
          {activeTab === "webhooks" && <WebhooksTab />}
        </div>
      </div>
    </div>
  );
}
