/**
 * MCP Tools: Import
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { isAutoFilteredEmail, isFreemailDomain } from "../../services/emailFilter";
import {
  buildConnectorSourceKey,
  normalizeConnectorProvider,
  normalizeEmailConnectorProvider,
} from "../../services/connectorIdentity";

const SERVICE_DOMAINS = new Set([
  "stripe.com",
  "github.com",
  "google.com",
  "linear.app",
  "notion.so",
  "slack.com",
  "vercel.com",
  "railway.app",
  "supabase.io",
  "supabase.com",
  "cloudflare.com",
  "amazonaws.com",
  "sendgrid.net",
  "mailchimp.com",
  "intercom.io",
  "zendesk.com",
  "calendly.com",
  "zoom.us",
  "figma.com",
  "loom.com",
]);

export type ConnectorEmailDirection = "inbound" | "outbound";

export interface ConnectorEmailRoutingInput {
  from: string;
  to?: string;
  mailbox_email?: string;
  direction?: ConnectorEmailDirection;
  source_provider?: string;
  source_account_id?: string;
  from_is_internal?: boolean;
  to_is_internal?: boolean;
  internet_message_id?: string;
  message_id?: string;
  conversation_id?: string;
}

export interface ConnectorEmailRoute {
  direction: ConnectorEmailDirection;
  directionSource: "connector" | "message_mailbox" | "batch_user_email";
  externalEmail?: string;
  mailboxEmail?: string;
}

function normalizeEmailAddress(value: string | null | undefined): string | undefined {
  const normalized = value?.trim().toLowerCase();
  return normalized || undefined;
}

/**
 * Resolve direction using connector-reported direction first, then the mailbox
 * that produced this message. The batch-level user email is a legacy fallback
 * for callers that import exactly one mailbox per batch.
 */
export function resolveConnectorEmailRoute(
  email: ConnectorEmailRoutingInput,
  legacyUserEmail?: string,
): ConnectorEmailRoute {
  const from = normalizeEmailAddress(email.from)!;
  const to = normalizeEmailAddress(email.to);
  const messageMailbox = normalizeEmailAddress(email.mailbox_email);
  const fallbackMailbox = normalizeEmailAddress(legacyUserEmail);
  const mailboxEmail = messageMailbox ?? fallbackMailbox;

  if (!email.direction && !mailboxEmail) {
    throw new Error(
      "Each email requires mailbox_email or connector-reported direction; user_email is accepted only as a legacy single-mailbox fallback",
    );
  }

  const direction = email.direction ?? (from === mailboxEmail ? "outbound" : "inbound");
  return {
    direction,
    directionSource: email.direction
      ? "connector"
      : messageMailbox
        ? "message_mailbox"
        : "batch_user_email",
    externalEmail: direction === "outbound" ? to : from,
    mailboxEmail,
  };
}

export function routeConnectorEmailBatch<T extends ConnectorEmailRoutingInput>(
  emails: readonly T[],
  legacyUserEmail?: string,
): Array<{ email: T; route: ConnectorEmailRoute }> {
  const routed = emails.map((email) => ({
    email,
    route: resolveConnectorEmailRoute(email, legacyUserEmail),
  }));
  const legacyFallbackRows = routed.filter(
    ({ route }) => route.directionSource === "batch_user_email",
  );
  if (legacyFallbackRows.length <= 1) return routed;

  const sourceNamespaces = new Set<string>();
  let hasUnknownNamespace = false;
  for (const { email } of legacyFallbackRows) {
    if (!email.source_provider && !email.source_account_id) {
      hasUnknownNamespace = true;
      continue;
    }
    sourceNamespaces.add(
      `${normalizeEmailConnectorProvider(email.source_provider, "unknown")}|${email.source_account_id ?? ""}`,
    );
  }

  if (sourceNamespaces.size > 1 || (sourceNamespaces.size > 0 && hasUnknownNamespace)) {
    throw new Error(
      "user_email cannot determine direction across multiple provider accounts; pass mailbox_email or connector-reported direction on every message",
    );
  }
  return routed;
}

const calendarImportTimestampSchema = z
  .string()
  .datetime({ offset: true })
  .describe("RFC 3339 timestamp with UTC Z or an explicit numeric offset");

export interface ConnectorEmailSourceIdentityInput extends ConnectorEmailRoutingInput {
  internet_message_id?: string;
  message_id?: string;
  conversation_id?: string;
}

export interface ConnectorEmailSourceKeys {
  sourceProvider?: string;
  sourceMessageKey?: string;
  legacySourceMessageKeys: string[];
}

/**
 * Build provider-qualified email keys. Microsoft Graph's Internet Message ID is
 * stable across moves, while the raw message ID remains necessary for source
 * access. Prefixing the opaque ID with its field name prevents collisions
 * between otherwise unrelated ID namespaces.
 */
export function buildConnectorEmailSourceKeys(
  email: ConnectorEmailSourceIdentityInput,
): ConnectorEmailSourceKeys {
  const sourceProvider = email.source_provider
    ? normalizeEmailConnectorProvider(email.source_provider)
    : undefined;
  const internetMessageId = email.internet_message_id?.trim();
  const messageId = email.message_id?.trim();
  const conversationId = email.conversation_id?.trim();

  if ((internetMessageId || messageId || conversationId) && !sourceProvider) {
    throw new Error(
      "source_provider is required when internet_message_id, message_id, or conversation_id is provided",
    );
  }
  if (!sourceProvider) return { legacySourceMessageKeys: [] };

  const selected = internetMessageId
    ? ["internet_message_id", internetMessageId] as const
    : messageId
      ? ["message_id", messageId] as const
      : conversationId
        ? ["conversation_id", conversationId] as const
        : undefined;
  const sourceMessageKey = selected
    ? buildConnectorSourceKey({
        provider: sourceProvider,
        accountId: email.source_account_id,
        objectId: `${selected[0]}:${selected[1]}`,
      })
    : undefined;
  const legacySourceMessageKeys = messageId
    ? [buildConnectorSourceKey({
        provider: sourceProvider,
        accountId: email.source_account_id,
        objectId: messageId,
      })].filter((key) => key !== sourceMessageKey)
    : [];

  return { sourceProvider, sourceMessageKey, legacySourceMessageKeys };
}

export function isInternalConnectorEmailCounterpart(
  email: ConnectorEmailRoutingInput,
  route: ConnectorEmailRoute,
  internalDomains: ReadonlySet<string>,
): boolean {
  const externalEmail = route.externalEmail;
  if (!externalEmail) return false;
  const isOutbound = route.direction === "outbound";
  if (isOutbound ? email.to_is_internal === true : email.from_is_internal === true) {
    return true;
  }
  const domain = externalEmail.split("@")[1];
  return Boolean(domain && internalDomains.has(domain));
}

export function prepareConnectorEmailBatch<
  T extends ConnectorEmailSourceIdentityInput & { date: string },
>(
  emails: readonly T[],
  legacyUserEmail?: string,
): Array<{ email: T; route: ConnectorEmailRoute; source: ConnectorEmailSourceKeys }> {
  return routeConnectorEmailBatch(emails, legacyUserEmail).map(({ email, route }) => {
    if (!route.externalEmail) {
      throw new Error("Each email must include the external sender or recipient for its resolved direction");
    }
    if (Number.isNaN(Date.parse(email.date))) {
      throw new Error("Each email date must be a valid ISO 8601 timestamp");
    }
    return { email, route, source: buildConnectorEmailSourceKeys(email) };
  });
}

export const calendarImportEventSchema = z
  .object({
    id: z.string().describe("Opaque, case-sensitive calendar event ID from provider"),
    calendar_provider: z
      .string()
      .trim()
      .min(1)
      .optional()
      .default("google_calendar")
      .describe("Calendar provider namespace. Defaults to google_calendar for legacy imports."),
    title: z.string(),
    start: calendarImportTimestampSchema,
    end: calendarImportTimestampSchema,
    attendees: z
      .array(
        z.object({
          email: z.string(),
          name: z.string().optional(),
          self: z.boolean().optional().describe("True if this is the user's own email"),
          is_internal: z.boolean().optional().describe("True only when this attendee belongs to the verified internal organization"),
        }),
      )
      .optional()
      .default([]),
    location: z.string().optional(),
    description: z.string().optional(),
    conference_link: z.string().optional(),
    source_account_id: z.string().optional(),
    source_calendar_id: z.string().optional(),
    source_calendar_name: z.string().optional(),
    calendar_event_uid: z.string().optional(),
    occurrence_key: z.string().optional(),
    source_url: z.string().url().optional().describe("Connector-supplied URL only"),
    is_all_day: z.boolean().optional(),
    calendar_status: z.string().optional(),
    user_response_status: z.string().optional(),
    is_cancelled: z.boolean().optional(),
    attendees_complete: z.boolean().optional().describe("True only when a full resource read supplied the complete attendee list"),
    is_internal_only: z.boolean().optional().describe("Authoritative marker that the event has no external attendees"),
  })
  .superRefine((event, context) => {
    if (Date.parse(event.end) <= Date.parse(event.start)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["end"],
        message: "end must be later than start",
      });
    }
  });

/**
 * Resolves which deal an email activity belongs to: the caller's explicit
 * deal_id, else the contact's only open deal. Contacts with zero or several
 * open deals stay unlinked (an ambiguous guess would put the email on the
 * wrong timeline).
 */
export function createEmailDealResolver(userId: string) {
  const openDealCache = new Map<string, string | null>();
  return async function resolveDealId(contactId: string, explicitDealId?: string): Promise<string | null> {
    if (explicitDealId) return explicitDealId;
    if (!openDealCache.has(contactId)) {
      const openDealIds = await storage.getOpenDealIdsForContact(contactId, userId);
      openDealCache.set(contactId, openDealIds.length === 1 ? openDealIds[0] : null);
    }
    return openDealCache.get(contactId) ?? null;
  };
}

/** Rejects the whole batch before any write when an explicit deal_id is not the caller's. */
export async function assertEmailDealsExist(userId: string, emails: Array<{ deal_id?: string }>) {
  const dealIds = [...new Set(emails.map((e) => e.deal_id).filter((id): id is string => Boolean(id)))];
  for (const dealId of dealIds) {
    if (!(await storage.getDeal(dealId, userId))) {
      throw new Error(`Deal ${dealId} not found`);
    }
  }
}

export function registerImportTools(server: McpServer, userId: string) {
  server.registerTool(
    "import_email_batch",
    {
      title: "Import Email Batch",
      annotations: { title: "Import Email Batch", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Import a batch of emails from Claude connectors. Matches senders/recipients " +
        "to existing contacts by email, creates new contacts for unknown external " +
        "addresses, creates or links companies for non-freemail domains, and creates " +
        "activity records for each email. Each email is linked to the contact's deal: the " +
        "deal_id you pass, or the contact's only open deal when there is exactly one.",
      inputSchema: z.object({
        emails: z
          .array(
            z.object({
              from: z.string().describe("Sender email address"),
              from_name: z.string().optional().describe("Sender display name from email headers"),
              to: z.string().optional().describe("Recipient email address"),
              to_name: z.string().optional().describe("Recipient display name from email headers"),
              subject: z.string(),
              date: calendarImportTimestampSchema,
              body_preview: z.string().optional(),
              thread_id: z.string().optional(),
              mailbox_email: z
                .string()
                .email()
                .optional()
                .describe("Email address of the mailbox that produced this message; required per message unless direction is connector-reported"),
              direction: z
                .enum(["inbound", "outbound"])
                .optional()
                .describe("Direction reported authoritatively by the connector"),
              source_provider: z.string().optional().describe("Native mail connector provider"),
              source_account_id: z.string().optional().describe("Mailbox, tenant, or connector account namespace"),
              from_is_internal: z.boolean().optional().describe("Authoritative internal classification for the sender"),
              to_is_internal: z.boolean().optional().describe("Authoritative internal classification for the recipient"),
              message_id: z.string().optional().describe("Opaque provider message ID retained for source access"),
              internet_message_id: z.string().optional().describe("Stable connector-supplied Internet Message ID used for duplicate detection"),
              conversation_id: z.string().optional().describe("Opaque provider thread or conversation ID"),
              source_url: z.string().url().optional().describe("Connector-supplied URL only"),
              deal_id: z
              .string()
              .optional()
              .describe("Deal to link this email to. Omit to auto-link when the contact has exactly one open deal"),
            })
          )
          .min(1)
          .describe("Array of emails to import"),
        user_email: z
          .string()
          .email()
          .optional()
          .describe("Legacy direction fallback for a batch containing exactly one mailbox; prefer mailbox_email on every message"),
        user_email_domains: z.array(z.string().trim().min(1)).optional().describe("Verified internal organization domains; internal correspondents are never imported as prospects"),
        exclude_domains: z.array(z.string()).optional(),
      }),
    },
    async (args) => {
      try {
        const userEmail = normalizeEmailAddress(args.user_email);
        // Validate direction, timestamps, and provider-qualified source identity
        // for the entire batch before any contact/company mutation occurs.
        const preparedEmails = prepareConnectorEmailBatch(args.emails, userEmail);
        await assertEmailDealsExist(userId, args.emails);
        const resolveDealId = createEmailDealResolver(userId);
        const mailboxEmails = new Set(
          preparedEmails
            .map(({ route }) => route.mailboxEmail)
            .filter((value): value is string => Boolean(value)),
        );
        let contactsCreated = 0;
        let activitiesCreated = 0;
        let contactsMatched = 0;
        let companiesCreated = 0;
        let companiesMatched = 0;
        let emailsFiltered = 0;
        let emailsDuplicate = 0;
        const providerCounts = new Map<string, number>();

        const profile = await storage.getUserProfile(userId);
        const autoFilterEnabled = profile?.autoEmailFilterEnabled ?? true;
        const internalDomains = new Set(
          (args.user_email_domains ?? []).map((domain) => domain.trim().toLowerCase()),
        );

        const contactCache = new Map<string, { id: string; name: string; companyId?: string | null } | null>();
        const companyCache = new Map<string, { id: string; name: string } | null>();

        const exclusions = await storage.getEmailExclusions(userId);
        const excludedDomains = new Set(
          exclusions.filter((e) => e.domain).map((e) => e.domain!.toLowerCase())
        );
        const excludedEmails = new Set(
          exclusions.filter((e) => e.email).map((e) => e.email!.toLowerCase())
        );

        for (const d of SERVICE_DOMAINS) excludedDomains.add(d);
        if (args.exclude_domains) {
          for (const d of args.exclude_domains) excludedDomains.add(d.toLowerCase());
        }

        function isExcluded(email: string): boolean {
          const lower = email.toLowerCase();
          if (excludedEmails.has(lower)) return true;
          const domain = lower.split("@")[1];
          if (domain && excludedDomains.has(domain)) return true;
          return false;
        }

        function companyNameFromDomain(domain: string): string {
          return domain
            .split(".")[0]
            .replace(/[_-]/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase());
        }

        async function resolveCompanyForEmail(email: string): Promise<{ id: string; name: string } | null> {
          const domain = email.toLowerCase().split("@")[1];
          if (!domain || excludedDomains.has(domain) || isFreemailDomain(domain)) return null;
          if (companyCache.has(domain)) return companyCache.get(domain)!;

          const existing = await storage.getCompanyByDomain(userId, domain);
          if (existing) {
            const data = existing.data as Record<string, unknown>;
            const entry = { id: existing.id, name: (data.name as string | undefined) ?? domain };
            companyCache.set(domain, entry);
            companiesMatched++;
            return entry;
          }

          const name = companyNameFromDomain(domain);
          const company = await storage.createCompany({
            userId,
            data: {
              name,
              domain,
              source: "email_import",
              status: "prospect",
            },
          });
          const entry = { id: company.id, name };
          companyCache.set(domain, entry);
          companiesCreated++;
          return entry;
        }

        async function resolveContact(email: string, fromName?: string): Promise<{ id: string; name: string; companyId?: string | null } | null> {
          const lower = email.toLowerCase();
          if (mailboxEmails.has(lower)) return null;
          if (isExcluded(lower)) return null;
          if (contactCache.has(lower)) return contactCache.get(lower)!;

          const existing = await storage.findContactByEmail(lower, userId);
          if (existing) {
            const cData = existing.data as Record<string, unknown>;
            let companyId = existing.companyId ?? null;
            if (!companyId) {
              const company = await resolveCompanyForEmail(lower);
              if (company) {
                await storage.updateContact(existing.id, userId, { companyId: company.id });
                companyId = company.id;
              }
            }
            const entry = { id: existing.id, name: cData.name as string, companyId };
            contactCache.set(lower, entry);
            contactsMatched++;
            return entry;
          }

          let displayName: string;
          if (fromName && fromName.trim().length > 0) {
            displayName = fromName.trim();
          } else {
            const namePart = lower.split("@")[0];
            displayName = namePart.replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
          }

          const tags = ["auto-imported"];
          const domain = lower.split("@")[1];
          const company = await resolveCompanyForEmail(lower);
          if (domain && isFreemailDomain(domain)) tags.push("freelancer");

          const newContact = await storage.createContact({
            userId,
            companyId: company?.id ?? null,
            data: {
              name: displayName,
              email: lower,
              source: "email_import",
              lifecycle_stage: "prospect",
              tags,
            },
          });

          const newData = newContact.data as Record<string, unknown>;
          const entry = { id: newContact.id, name: newData.name as string, companyId: company?.id ?? null };
          contactCache.set(lower, entry);
          contactsCreated++;
          return entry;
        }

        for (const { email, route, source } of preparedEmails) {
          const isOutbound = route.direction === "outbound";
          const externalEmail = route.externalEmail;
          const externalName = isOutbound ? email.to_name : email.from_name;

          if (!externalEmail) continue;
          if (route.mailboxEmail && externalEmail === route.mailboxEmail) continue;
          if (isInternalConnectorEmailCounterpart(email, route, internalDomains)) {
            emailsFiltered++;
            continue;
          }

          if (!isOutbound && autoFilterEnabled && isAutoFilteredEmail(externalEmail, email.subject)) {
            emailsFiltered++;
            continue;
          }

          const { sourceProvider, sourceMessageKey, legacySourceMessageKeys } = source;
          const duplicateKeys = [sourceMessageKey, ...legacySourceMessageKeys].filter(
            (key): key is string => Boolean(key),
          );
          if (duplicateKeys.length > 0 && await Promise.all(
            duplicateKeys.map((key) => storage.findActivityBySourceMessageKey(userId, key)),
          ).then((existing) => existing.some(Boolean))) {
            emailsDuplicate++;
            continue;
          }
          const contact = await resolveContact(externalEmail, externalName);
          if (!contact) continue;


          const dealId = await resolveDealId(contact.id, email.deal_id);

          await storage.createActivity({
            userId,
            contactId: contact.id,
            dealId,
            data: {
              type: "email",
              direction: isOutbound ? "outbound" : "inbound",
              subject: email.subject,
              content: email.body_preview ?? null,
              direction_source: route.directionSource,
              ...(route.mailboxEmail ? { mailbox_email: route.mailboxEmail } : {}),
              ...(email.thread_id ? { thread_id: email.thread_id } : {}),
              ...(sourceProvider ? { source_provider: sourceProvider } : {}),
              ...(email.source_account_id ? { source_account_id: email.source_account_id } : {}),
              ...(sourceMessageKey ? { source_message_key: sourceMessageKey } : {}),
              ...(email.message_id ? { message_id: email.message_id } : {}),
              ...(email.internet_message_id ? { internet_message_id: email.internet_message_id } : {}),
              ...(email.conversation_id ? { conversation_id: email.conversation_id } : {}),
              ...(email.source_url ? { source_url: email.source_url } : {}),
            },
            occurredAt: new Date(email.date),
          });

          await storage.advanceContactLastActivity(contact.id, userId, new Date(email.date));
          if (dealId) await storage.advanceDealLastActivity(dealId, userId, new Date(email.date));

          activitiesCreated++;
          if (sourceProvider) providerCounts.set(sourceProvider, (providerCounts.get(sourceProvider) ?? 0) + 1);
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  contacts_created: contactsCreated,
                  contacts_matched: contactsMatched,
                  companies_created: companiesCreated,
                  companies_matched: companiesMatched,
                  activities_created: activitiesCreated,
                  emails_filtered: emailsFiltered,
                  emails_duplicate: emailsDuplicate,
                  providers_processed: Object.fromEntries(providerCounts),
                  total_emails_processed: args.emails.length,
                  summary: `Processed ${args.emails.length} emails: ${contactsMatched} matched, ${contactsCreated} new contacts, ${companiesMatched} matched companies, ${companiesCreated} new companies, ${activitiesCreated} activities logged, ${emailsFiltered} auto-filtered.`,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "log_email_activity",
    {
      title: "Log Email Activity",
      annotations: { title: "Log Email Activity", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Log email activities for known contacts only (does not create new contacts). " +
        "Lighter alternative to import_email_batch when you only want to log activities. " +
        "Each email is linked to the deal_id you pass, or to the contact's only open deal when there is exactly one.",
      inputSchema: z.object({
        emails: z
          .array(
            z.object({
              from: z.string(),
              to: z.string().optional(),
              subject: z.string(),
              date: calendarImportTimestampSchema,
              body_preview: z.string().optional(),
              thread_id: z.string().optional(),
              mailbox_email: z
                .string()
                .email()
                .optional()
                .describe("Email address of the mailbox that produced this message; required per message unless direction is connector-reported"),
              direction: z
                .enum(["inbound", "outbound"])
                .optional()
                .describe("Direction reported authoritatively by the connector"),
              source_provider: z.string().optional(),
              source_account_id: z.string().optional(),
              from_is_internal: z.boolean().optional(),
              to_is_internal: z.boolean().optional(),
              message_id: z.string().optional(),
              internet_message_id: z.string().optional(),
              conversation_id: z.string().optional(),
              source_url: z.string().url().optional(),
              deal_id: z
              .string()
              .optional()
              .describe("Deal to link this email to. Omit to auto-link when the contact has exactly one open deal"),
            })
          )
          .min(1),
        user_email: z
          .string()
          .email()
          .optional()
          .describe("Legacy direction fallback for a batch containing exactly one mailbox; prefer mailbox_email on every message"),
        user_email_domains: z.array(z.string().trim().min(1)).optional().describe("Verified internal organization domains; internal correspondents are never logged as sales activity"),
      }),
    },
    async (args) => {
      try {
        const userEmail = normalizeEmailAddress(args.user_email);
        // Validate the entire batch before any activity lookup or write.
        const preparedEmails = prepareConnectorEmailBatch(args.emails, userEmail);
        await assertEmailDealsExist(userId, args.emails);
        const resolveDealId = createEmailDealResolver(userId);
        let activitiesCreated = 0;
        let contactsMatched = 0;
        let emailsFiltered = 0;
        let emailsDuplicate = 0;
        const providerCounts = new Map<string, number>();

        const profile = await storage.getUserProfile(userId);
        const autoFilterEnabled = profile?.autoEmailFilterEnabled ?? true;
        const internalDomains = new Set(
          (args.user_email_domains ?? []).map((domain) => domain.trim().toLowerCase()),
        );

        const contactCache = new Map<string, { id: string; name: string } | null>();

        for (const { email, route, source } of preparedEmails) {
          const isOutbound = route.direction === "outbound";
          const externalEmail = route.externalEmail;

          if (!externalEmail) continue;
          if (route.mailboxEmail && externalEmail === route.mailboxEmail) continue;
          if (isInternalConnectorEmailCounterpart(email, route, internalDomains)) {
            emailsFiltered++;
            continue;
          }

          if (!isOutbound && autoFilterEnabled && isAutoFilteredEmail(externalEmail, email.subject)) {
            emailsFiltered++;
            continue;
          }

          if (!contactCache.has(externalEmail)) {
            const contact = await storage.findContactByEmail(externalEmail, userId);
            if (contact) {
              const cData = contact.data as Record<string, unknown>;
              contactCache.set(externalEmail, { id: contact.id, name: cData.name as string });
              contactsMatched++;
            } else {
              contactCache.set(externalEmail, null);
            }
          }

          const { sourceProvider, sourceMessageKey, legacySourceMessageKeys } = source;
          const duplicateKeys = [sourceMessageKey, ...legacySourceMessageKeys].filter(
            (key): key is string => Boolean(key),
          );
          if (duplicateKeys.length > 0 && await Promise.all(
            duplicateKeys.map((key) => storage.findActivityBySourceMessageKey(userId, key)),
          ).then((existing) => existing.some(Boolean))) {
            emailsDuplicate++;
            continue;
          }
          const contact = contactCache.get(externalEmail);
          if (!contact) continue;


          const dealId = await resolveDealId(contact.id, email.deal_id);

          await storage.createActivity({
            userId,
            contactId: contact.id,
            dealId,
            data: {
              type: "email",
              direction: isOutbound ? "outbound" : "inbound",
              subject: email.subject,
              content: email.body_preview ?? null,
              direction_source: route.directionSource,
              ...(route.mailboxEmail ? { mailbox_email: route.mailboxEmail } : {}),
              ...(email.thread_id ? { thread_id: email.thread_id } : {}),
              ...(sourceProvider ? { source_provider: sourceProvider } : {}),
              ...(email.source_account_id ? { source_account_id: email.source_account_id } : {}),
              ...(sourceMessageKey ? { source_message_key: sourceMessageKey } : {}),
              ...(email.message_id ? { message_id: email.message_id } : {}),
              ...(email.internet_message_id ? { internet_message_id: email.internet_message_id } : {}),
              ...(email.conversation_id ? { conversation_id: email.conversation_id } : {}),
              ...(email.source_url ? { source_url: email.source_url } : {}),
            },
            occurredAt: new Date(email.date),
          });

          await storage.advanceContactLastActivity(contact.id, userId, new Date(email.date));
          if (dealId) await storage.advanceDealLastActivity(dealId, userId, new Date(email.date));

          activitiesCreated++;
          if (sourceProvider) providerCounts.set(sourceProvider, (providerCounts.get(sourceProvider) ?? 0) + 1);
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  activities_created: activitiesCreated,
                  contacts_matched: contactsMatched,
                  emails_filtered: emailsFiltered,
                  emails_duplicate: emailsDuplicate,
                  providers_processed: Object.fromEntries(providerCounts),
                  summary: `Logged ${activitiesCreated} activities for ${contactsMatched} known contacts, ${emailsFiltered} auto-filtered.`,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    "import_past_meetings",
    {
      title: "Import Past Meetings",
      annotations: { title: "Import Past Meetings", readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description:
        "Import past calendar meetings into CloseDeals. Creates meeting records, contacts, " +
        "and companies from attendee data. Cross-references attendees with existing email " +
        "history. Returns enriched data so you can suggest deals and opportunities.",
      inputSchema: z.object({
        calendar_events: z
          .array(calendarImportEventSchema)
          .min(1)
          .describe("Array of calendar events to import"),
        user_email_domain: z.string().describe("A verified user email domain for legacy callers (e.g. 'example.com')"),
        user_email_domains: z.array(z.string().trim().min(1)).optional().describe("All verified internal organization domains. Prefer this when available."),
        exclude_domains: z.array(z.string()).optional(),
        cross_reference_emails: z.boolean().optional().default(true),
      }),
    },
    async (args) => {
      try {
        const internalDomains = new Set([
          args.user_email_domain.trim().toLowerCase(),
          ...(args.user_email_domains ?? []).map((domain) => domain.trim().toLowerCase()),
        ]);

        const exclusions = await storage.getEmailExclusions(userId);
        const excludedDomains = new Set(
          exclusions.filter((e) => e.domain).map((e) => e.domain!.toLowerCase())
        );
        for (const d of SERVICE_DOMAINS) excludedDomains.add(d);
        for (const domain of internalDomains) excludedDomains.add(domain);
        if (args.exclude_domains) {
          for (const d of args.exclude_domains) excludedDomains.add(d.toLowerCase());
        }

        const contactCache = new Map<string, { id: string; name: string; isNew: boolean } | null>();
        const companyCache = new Map<string, { id: string; name: string; isNew: boolean } | null>();

        let meetingsCreated = 0;
        let meetingsSkipped = 0;
        let contactsCreated = 0;
        let contactsMatched = 0;
        let companiesCreated = 0;
        let companiesMatched = 0;
        let activitiesLogged = 0;

        const companyMeetings = new Map<
          string,
          { domain: string; name: string; contactIds: Set<string>; meetingCount: number; emailHistoryCount: number }
        >();

        function isExternalAttendee(
          email: string,
          self?: boolean,
          isInternal?: boolean,
        ): boolean {
          if (self || isInternal === true) return false;
          const domain = email.toLowerCase().split("@")[1];
          if (!domain) return false;
          if (internalDomains.has(domain)) return false;
          if (excludedDomains.has(domain)) return false;
          return true;
        }

        async function resolveCompany(domain: string): Promise<{ id: string; name: string; isNew: boolean } | null> {
          if (companyCache.has(domain)) return companyCache.get(domain)!;
          if (excludedDomains.has(domain) || isFreemailDomain(domain)) {
            companyCache.set(domain, null);
            return null;
          }

          const existing = await storage.getCompanyByDomain(userId, domain);
          if (existing) {
            const cData = existing.data as Record<string, unknown>;
            const entry = { id: existing.id, name: (cData.name as string) ?? domain, isNew: false };
            companyCache.set(domain, entry);
            companiesMatched++;
            return entry;
          }

          const companyName = domain.split(".")[0].replace(/[_-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
          const company = await storage.createCompany({
            userId,
            data: {
              name: companyName,
              domain,
              source: "calendar_import",
              status: "prospect",
            },
          });
          const entry = { id: company.id, name: companyName, isNew: true };
          companyCache.set(domain, entry);
          companiesCreated++;
          return entry;
        }

        async function resolveContact(
          email: string,
          name?: string
        ): Promise<{ id: string; name: string; isNew: boolean; companyId?: string } | null> {
          const lower = email.toLowerCase();
          if (contactCache.has(lower)) {
            const cached = contactCache.get(lower);
            return cached ? { ...cached, companyId: undefined } : null;
          }

          const existing = await storage.findContactByEmail(lower, userId);
          if (existing) {
            const cData = existing.data as Record<string, unknown>;
            const entry = { id: existing.id, name: (cData.name as string) ?? lower, isNew: false };
            contactCache.set(lower, entry);
            contactsMatched++;
            return { ...entry, companyId: existing.companyId ?? undefined };
          }

          const domain = lower.split("@")[1];
          const company = domain ? await resolveCompany(domain) : null;

          let displayName: string;
          if (name && name.trim().length > 0) {
            displayName = name.trim();
          } else {
            const namePart = lower.split("@")[0];
            displayName = namePart.replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
          }

          const tags = ["auto-imported"];
          if (!company && domain && isFreemailDomain(domain)) tags.push("freelancer");

          const newContact = await storage.createContact({
            userId,
            companyId: company?.id ?? null,
            data: {
              name: displayName,
              email: lower,
              source: "calendar_import",
              lifecycle_stage: "prospect",
              tags,
            },
          });

          const entry = { id: newContact.id, name: displayName, isNew: true };
          contactCache.set(lower, entry);
          contactsCreated++;
          return { ...entry, companyId: company?.id };
        }

        const errors: string[] = [];

        for (const event of args.calendar_events) {
          const externalAttendees = (event.attendees ?? []).filter((attendee) =>
            isExternalAttendee(attendee.email, attendee.self, attendee.is_internal),
          );
          const attendeeClassificationComplete = event.attendees_complete === true &&
            (internalDomains.size > 0 || (event.attendees ?? []).every((attendee) => attendee.is_internal !== undefined || attendee.self));
          const derivedInternalOnly = event.is_internal_only ??
            (attendeeClassificationComplete ? externalAttendees.length === 0 : undefined);

          const startsAt = new Date(event.start);
          const endsAt = new Date(event.end);
          if (isNaN(startsAt.getTime()) || isNaN(endsAt.getTime()) || endsAt <= startsAt) {
            meetingsSkipped++;
            continue;
          }

          const calendarProvider = storage.normalizeCalendarProvider(event.calendar_provider);
          const sourceIdentity = {
            calendarProvider,
            sourceAccountId: event.source_account_id,
            sourceCalendarId: event.source_calendar_id,
            calendarEventUid: event.calendar_event_uid,
            occurrenceKey: event.occurrence_key,
          };
          const calendarSourceKey = storage.buildCalendarSourceKey(event.id, sourceIdentity);
          const normalizedCalendarStatus = event.calendar_status?.trim().toLowerCase();
          const hasCancellationEvidence = event.is_cancelled !== undefined || normalizedCalendarStatus !== undefined;
          const isCancelled = event.is_cancelled === true ||
            ["cancelled", "canceled", "deleted"].includes(normalizedCalendarStatus ?? "");
          const isDeclined = event.user_response_status?.trim().toLowerCase() === "declined";
          const isInactive = isCancelled || event.is_all_day === true || isDeclined;
          const calendarProvenance = {
            calendar_event_id: event.id,
            calendar_source_key: calendarSourceKey,
            calendar_provider: calendarProvider,
            ...(event.source_account_id !== undefined ? { source_account_id: event.source_account_id } : {}),
            ...(event.source_calendar_id !== undefined ? { source_calendar_id: event.source_calendar_id } : {}),
            ...(event.source_calendar_name !== undefined ? { source_calendar_name: event.source_calendar_name } : {}),
            ...(event.calendar_event_uid !== undefined ? { calendar_event_uid: event.calendar_event_uid } : {}),
            ...(event.occurrence_key !== undefined ? { occurrence_key: event.occurrence_key } : {}),
            ...(event.source_url !== undefined ? { source_url: event.source_url } : {}),
            ...(event.is_all_day !== undefined ? { is_all_day: event.is_all_day } : {}),
            ...(normalizedCalendarStatus !== undefined ? { calendar_status: normalizedCalendarStatus } : {}),
            ...(event.user_response_status !== undefined
              ? { user_response_status: event.user_response_status }
              : {}),
            ...(hasCancellationEvidence ? { is_cancelled: isCancelled } : {}),
            ...(derivedInternalOnly !== undefined ? { is_internal_only: derivedInternalOnly } : {}),
          };

          try {
            const existingMeeting = await storage.findMeetingByCalendarEventId(
              event.id,
              userId,
              sourceIdentity,
            );
            if (existingMeeting) {
              // Upgrade legacy rows with provider-qualified identity and retain
              // any existing meeting content gathered after the original import.
              await storage.updateMeeting(existingMeeting.id, userId, {
                data: calendarProvenance,
                sourceCalendarId: event.source_calendar_id ?? null,
                sourceCalendarName: event.source_calendar_name ?? null,
              });
              meetingsSkipped++;
              continue;
            }
          } catch (err) {
            const msg = `[import_past_meetings] dedup check failed: ${err instanceof Error ? err.message : String(err)}`;
            console.error(msg);
            errors.push(msg);
            meetingsSkipped++;
            continue;
          }

          // Tombstones and inactive events update existing records above but
          // never create a new meeting, contact, company, or activity.
          if (isInactive) {
            meetingsSkipped++;
            continue;
          }

          let meeting;
          try {
            const meetingData = {
              ...calendarProvenance,
              is_all_day: event.is_all_day ?? false,
              calendar_status: normalizedCalendarStatus ?? "confirmed",
              user_response_status: event.user_response_status ?? null,
              is_cancelled: isCancelled,
              ...(derivedInternalOnly !== undefined ? { is_internal_only: derivedInternalOnly } : {}),
              title: event.title,
              description: event.description ?? null,
              location: event.location ?? null,
              conference_link: event.conference_link ?? null,
            };
            meeting = await storage.createMeeting({
              userId,
              data: meetingData,
              sourceCalendarId: event.source_calendar_id ?? null,
              sourceCalendarName: event.source_calendar_name ?? null,
              startsAt,
              endsAt,
            });
          } catch (err) {
            const msg = `[import_past_meetings] createMeeting failed: ${err instanceof Error ? err.message : String(err)}`;
            console.error(msg);
            errors.push(msg);
            meetingsSkipped++;
            continue;
          }
          meetingsCreated++;

          const domainsCountedForThisMeeting = new Set<string>();

          for (const attendee of externalAttendees) {
            if (!attendee.email) continue;

            let contact;
            try {
              contact = await resolveContact(attendee.email, attendee.name);
            } catch (err) {
              const msg = `[import_past_meetings] resolveContact failed: ${err instanceof Error ? err.message : String(err)}`;
              console.error(msg);
              errors.push(msg);
              continue;
            }
            if (!contact) continue;

            try {
              await storage.addMeetingAttendee({
                meetingId: meeting.id,
                contactId: contact.id,
                data: {},
              }, userId);
            } catch (err) {
              console.error(`[import_past_meetings] addMeetingAttendee failed: ${err instanceof Error ? err.message : String(err)}`);
            }

            try {
              await storage.createActivity({
                userId,
                contactId: contact.id,
                dealId: null,
                meetingId: meeting.id,
                data: {
                  type: "meeting",
                  direction: "internal",
                  subject: `Meeting: ${event.title}`,
                  content: event.description ?? null,
                },
                occurredAt: startsAt,
              });
              activitiesLogged++;
            } catch (err) {
              console.error(`[import_past_meetings] createActivity failed: ${err instanceof Error ? err.message : String(err)}`);
            }

            try {
              await storage.advanceContactLastActivity(contact.id, userId, startsAt);
            } catch (err) {
              console.error(`[import_past_meetings] updateContact lastActivityAt failed: ${err instanceof Error ? err.message : String(err)}`);
            }

            const domain = attendee.email.toLowerCase().split("@")[1];
            if (domain && !excludedDomains.has(domain)) {
              const companyInfo = companyCache.get(domain);
              if (companyInfo) {
                if (!companyMeetings.has(domain)) {
                  companyMeetings.set(domain, {
                    domain,
                    name: companyInfo.name,
                    contactIds: new Set(),
                    meetingCount: 0,
                    emailHistoryCount: 0,
                  });
                }
                const tracker = companyMeetings.get(domain)!;
                tracker.contactIds.add(contact.id);
                if (!domainsCountedForThisMeeting.has(domain)) {
                  tracker.meetingCount++;
                  domainsCountedForThisMeeting.add(domain);
                }
              }
            }
          }
        }

        if (args.cross_reference_emails) {
          for (const [, tracker] of companyMeetings) {
            for (const contactId of tracker.contactIds) {
              const activities = await storage.getActivityTimeline(userId, {
                contactId,
                limit: 50,
              });
              const emailCount = activities.filter(
                (a) => (a.data as Record<string, unknown>).type === "email"
              ).length;
              tracker.emailHistoryCount += emailCount;
            }
          }
        }

        const companySummaries = Array.from(companyMeetings.values())
          .map((t) => ({
            domain: t.domain,
            name: t.name,
            contacts_count: t.contactIds.size,
            meetings_count: t.meetingCount,
            email_history_count: t.emailHistoryCount,
            engagement_score: t.meetingCount + t.emailHistoryCount,
          }))
          .sort((a, b) => b.engagement_score - a.engagement_score);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  meetings_created: meetingsCreated,
                  meetings_skipped: meetingsSkipped,
                  contacts_created: contactsCreated,
                  contacts_matched: contactsMatched,
                  companies_created: companiesCreated,
                  companies_matched: companiesMatched,
                  activities_logged: activitiesLogged,
                  total_events_processed: args.calendar_events.length,
                  company_summaries: companySummaries.slice(0, 20),
                  suggested_review: companySummaries.filter((c) => c.engagement_score >= 3).slice(0, 10),
                  errors: errors.length > 0 ? errors : undefined,
                  summary:
                    `Imported ${meetingsCreated} meetings from ${args.calendar_events.length} events. ` +
                    `${contactsCreated} new contacts, ${companiesCreated} new companies. ` +
                    `${companySummaries.filter((c) => c.engagement_score >= 3).length} companies with significant engagement.` +
                    (errors.length > 0 ? ` ${errors.length} errors encountered.` : ""),
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
          isError: true,
        };
      }
    }
  );
}
