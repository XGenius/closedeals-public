import { z } from "zod";

// ============================================================================
// ENUMS - string-literal unions
// ============================================================================

export type PipelineStatus =
  | "pending"
  | "queued"
  | "started"
  | "completed"
  | "failed";

export const pipelineStatusValues = [
  "pending",
  "queued",
  "started",
  "completed",
  "failed",
] as const;

export type WebhookStatus =
  | "received"
  | "processing"
  | "success"
  | "error"
  | "ignored";

export const webhookStatusValues = [
  "received",
  "processing",
  "success",
  "error",
  "ignored",
] as const;

export type NotificationType =
  | "morning_brief"
  | "post_meeting"
  | "churn_alert"
  | "payment_alert"
  | "cold_contact"
  | "stale_deal"
  | "integration_error"
  | "onboarding_hint"
  | "expansion_alert"
  | "new_contacts_detected";

export const notificationTypeValues = [
  "morning_brief",
  "post_meeting",
  "churn_alert",
  "payment_alert",
  "cold_contact",
  "stale_deal",
  "integration_error",
  "onboarding_hint",
  "expansion_alert",
  "new_contacts_detected",
] as const;

export type DocumentStatus = "pending" | "processing" | "ready" | "error";

export const documentStatusValues = [
  "pending",
  "processing",
  "ready",
  "error",
] as const;

export type IntelType =
  | "company_news"
  | "job_change"
  | "funding"
  | "product_launch"
  | "leadership_change"
  | "website_update"
  | "linkedin_update"
  | "tech_stack"
  | "job_openings";

export const intelTypeValues = [
  "company_news",
  "job_change",
  "funding",
  "product_launch",
  "leadership_change",
  "website_update",
  "linkedin_update",
  "tech_stack",
  "job_openings",
] as const;

// ============================================================================
// SHARED PRIMITIVES
// ============================================================================

type JsonRecord = Record<string, unknown>;
type JsonValue = unknown;

// ============================================================================
// USERS
// ============================================================================

export interface User {
  [key: string]: unknown;
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const upsertUserSchema = z.object({
  id: z.string(),
  email: z.string().nullish(),
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  profileImageUrl: z.string().nullish(),
});

export const insertUserSchema = z.object({
  email: z.string().nullish(),
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  profileImageUrl: z.string().nullish(),
});

export type UpsertUser = z.infer<typeof upsertUserSchema>;
export type InsertUser = z.infer<typeof insertUserSchema>;

// ============================================================================
// SETTINGS
// ============================================================================

export interface Settings {
  [key: string]: unknown;
  id: string;
  userId: string;
  webhookToken: string;
  llmProvider: string | null;
  scraperProvider: string | null;
  timezone: string;
  updatedAt: Date;
}

export const insertSettingsSchema = z.object({
  userId: z.string(),
  webhookToken: z.string().optional(),
  llmProvider: z.string().nullish(),
  scraperProvider: z.string().nullish(),
  timezone: z.string().optional(),
});

export type InsertSettings = z.infer<typeof insertSettingsSchema>;

// ============================================================================
// JOBS
// ============================================================================

export interface Job {
  [key: string]: unknown;
  id: string;
  userId: string;
  type: string;
  stage: string | null;
  providerJobId: string | null;
  input: JsonValue | null;
  result: JsonValue | null;
  status: PipelineStatus;
  errorMessage: string | null;
  retryCount: number;
  maxRetries: number;
  metadata: JsonValue | null;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  updatedAt: Date;
  expiresAt: Date | null;
}

export const insertJobSchema = z.object({
  userId: z.string(),
  type: z.string(),
  stage: z.string().nullish(),
  providerJobId: z.string().nullish(),
  input: z.unknown().nullish(),
  result: z.unknown().nullish(),
  status: z.enum(pipelineStatusValues).optional(),
  errorMessage: z.string().nullish(),
  retryCount: z.number().int().optional(),
  maxRetries: z.number().int().optional(),
  metadata: z.unknown().nullish(),
  startedAt: z.union([z.date(), z.string()]).nullish(),
  completedAt: z.union([z.date(), z.string()]).nullish(),
  expiresAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertJob = z.infer<typeof insertJobSchema>;

// ============================================================================
// WEBHOOK LOGS
// ============================================================================

export interface WebhookLog {
  [key: string]: unknown;
  id: string;
  userId: string | null;
  webhookType: string;
  token: string | null;
  status: WebhookStatus;
  httpStatus: number | null;
  requestBody: JsonValue | null;
  responseBody: JsonValue | null;
  errorMessage: string | null;
  processingTimeMs: number | null;
  metadata: JsonValue | null;
  createdAt: Date;
}

export const insertWebhookLogSchema = z.object({
  userId: z.string().nullish(),
  webhookType: z.string(),
  token: z.string().nullish(),
  status: z.enum(webhookStatusValues).optional(),
  httpStatus: z.number().int().nullish(),
  requestBody: z.unknown().nullish(),
  responseBody: z.unknown().nullish(),
  errorMessage: z.string().nullish(),
  processingTimeMs: z.number().int().nullish(),
  metadata: z.unknown().nullish(),
});

export type InsertWebhookLog = z.infer<typeof insertWebhookLogSchema>;

// ============================================================================
// API CALL LOGS
// ============================================================================

export interface ApiCallLog {
  [key: string]: unknown;
  id: string;
  userId: string | null;
  serviceName: string;
  httpMethod: string;
  url: string;
  requestHeaders: JsonValue | null;
  requestBody: JsonValue | null;
  responseStatus: number | null;
  responseHeaders: JsonValue | null;
  responseBody: JsonValue | null;
  errorMessage: string | null;
  durationMs: number | null;
  metadata: JsonValue | null;
  createdAt: Date;
}

export const insertApiCallLogSchema = z.object({
  userId: z.string().nullish(),
  serviceName: z.string(),
  httpMethod: z.string(),
  url: z.string(),
  requestHeaders: z.unknown().nullish(),
  requestBody: z.unknown().nullish(),
  responseStatus: z.number().int().nullish(),
  responseHeaders: z.unknown().nullish(),
  responseBody: z.unknown().nullish(),
  errorMessage: z.string().nullish(),
  durationMs: z.number().int().nullish(),
  metadata: z.unknown().nullish(),
});

export type InsertApiCallLog = z.infer<typeof insertApiCallLogSchema>;

// ============================================================================
// USER PROFILES
// ============================================================================

export interface UserProfile {
  [key: string]: unknown;
  id: string;
  userId: string;
  companyOverview: JsonRecord;
  productsServices: JsonValue;
  icp: JsonRecord;
  salesProcess: JsonRecord;
  tonePreferences: JsonRecord;
  voiceProfile: JsonValue | null;
  scheduledTaskPreferences: JsonValue | null;
  websiteScrapeData: JsonValue | null;
  coldThresholdDays: number | null;
  staleDealThresholdDays: number | null;
  staleThresholdDays: number | null;
  briefTime: string | null;
  briefEmailEnabled: boolean | null;
  briefFeedEnabled: boolean | null;
  timezone: string | null;
  autoEmailFilterEnabled: boolean | null;
  tier: string | null;
  mcpMessagesUsed: number | null;
  mcpMessagesLimit: number | null;
  mcpTokenHash: string | null;
  mcpTokenExpiresAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export const insertUserProfileSchema = z.object({
  userId: z.string(),
  companyOverview: z.record(z.string(), z.unknown()).optional(),
  productsServices: z.unknown().optional(),
  icp: z.record(z.string(), z.unknown()).optional(),
  salesProcess: z.record(z.string(), z.unknown()).optional(),
  tonePreferences: z.record(z.string(), z.unknown()).optional(),
  voiceProfile: z.unknown().nullish(),
  scheduledTaskPreferences: z.unknown().nullish(),
  websiteScrapeData: z.unknown().nullish(),
  coldThresholdDays: z.number().int().nullish(),
  staleDealThresholdDays: z.number().int().nullish(),
  staleThresholdDays: z.number().int().nullish(),
  briefTime: z.string().nullish(),
  briefEmailEnabled: z.boolean().nullish(),
  briefFeedEnabled: z.boolean().nullish(),
  timezone: z.string().nullish(),
  autoEmailFilterEnabled: z.boolean().nullish(),
  tier: z.string().nullish(),
  mcpMessagesUsed: z.number().int().nullish(),
  mcpMessagesLimit: z.number().int().nullish(),
  mcpTokenHash: z.string().nullish(),
  mcpTokenExpiresAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertUserProfile = z.infer<typeof insertUserProfileSchema>;

// ============================================================================
// COMPANIES
// ============================================================================

export interface Company {
  [key: string]: unknown;
  id: string;
  userId: string;
  data: JsonRecord;
  lastActivityAt: Date | null;
  lastEnrichedAt: Date | null;
  embedding: number[] | null;
  searchVector: unknown;
  createdAt: Date | null;
  updatedAt: Date | null;
  deletedAt: Date | null;
}

export const insertCompanySchema = z.object({
  userId: z.string(),
  data: z.record(z.string(), z.unknown()).optional(),
  lastActivityAt: z.union([z.date(), z.string()]).nullish(),
  lastEnrichedAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertCompany = z.infer<typeof insertCompanySchema>;

// ============================================================================
// CONTACTS
// ============================================================================

export interface Contact {
  [key: string]: unknown;
  id: string;
  userId: string;
  companyId: string | null;
  data: JsonRecord;
  lastActivityAt: Date | null;
  embedding: number[] | null;
  searchVector: unknown;
  createdAt: Date | null;
  updatedAt: Date | null;
  deletedAt: Date | null;
}

export const insertContactSchema = z.object({
  userId: z.string(),
  companyId: z.string().nullish(),
  data: z.record(z.string(), z.unknown()).optional(),
  lastActivityAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertContact = z.infer<typeof insertContactSchema>;

// ============================================================================
// DEALS
// ============================================================================

export interface Deal {
  [key: string]: unknown;
  id: string;
  userId: string;
  companyId: string | null;
  data: JsonRecord;
  lastActivityAt: Date | null;
  embedding: number[] | null;
  searchVector: unknown;
  createdAt: Date | null;
  updatedAt: Date | null;
  deletedAt: Date | null;
}

export const insertDealSchema = z.object({
  userId: z.string(),
  companyId: z.string().nullish(),
  data: z.record(z.string(), z.unknown()).optional(),
  lastActivityAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertDeal = z.infer<typeof insertDealSchema>;

// ============================================================================
// DEAL CONTACTS
// ============================================================================

export interface DealContact {
  [key: string]: unknown;
  dealId: string;
  contactId: string;
  role: string | null;
}

export const insertDealContactSchema = z.object({
  dealId: z.string(),
  contactId: z.string(),
  role: z.string().nullish(),
});

export type InsertDealContact = z.infer<typeof insertDealContactSchema>;

// ============================================================================
// MEETINGS
// ============================================================================

export interface Meeting {
  [key: string]: unknown;
  id: string;
  userId: string;
  dealId: string | null;
  data: JsonRecord;
  sourceCalendarId: string | null;
  sourceCalendarName: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  deletedAt: Date | null;
}

export const insertMeetingSchema = z.object({
  userId: z.string(),
  dealId: z.string().nullish(),
  data: z.record(z.string(), z.unknown()).optional(),
  sourceCalendarId: z.string().nullish(),
  sourceCalendarName: z.string().nullish(),
  startsAt: z.union([z.date(), z.string()]).nullish(),
  endsAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertMeeting = z.infer<typeof insertMeetingSchema>;

// ============================================================================
// MEETING ATTENDEES
// ============================================================================

export interface MeetingAttendee {
  [key: string]: unknown;
  meetingId: string;
  contactId: string;
  data: JsonRecord;
}

export const insertMeetingAttendeeSchema = z.object({
  meetingId: z.string(),
  contactId: z.string(),
  data: z.record(z.string(), z.unknown()).optional(),
});

export type InsertMeetingAttendee = z.infer<typeof insertMeetingAttendeeSchema>;

// ============================================================================
// ACTIVITIES
// ============================================================================

export interface Activity {
  [key: string]: unknown;
  id: string;
  userId: string;
  contactId: string | null;
  dealId: string | null;
  meetingId: string | null;
  data: JsonRecord;
  occurredAt: Date;
  createdAt: Date | null;
  embedding: number[] | null;
  searchVector: unknown;
}

export const insertActivitySchema = z.object({
  userId: z.string(),
  contactId: z.string().nullish(),
  dealId: z.string().nullish(),
  meetingId: z.string().nullish(),
  data: z.record(z.string(), z.unknown()).optional(),
  occurredAt: z.union([z.date(), z.string()]).optional(),
});

export type InsertActivity = z.infer<typeof insertActivitySchema>;

// ============================================================================
// TASKS
// ============================================================================

export interface Task {
  [key: string]: unknown;
  id: string;
  userId: string;
  contactId: string | null;
  dealId: string | null;
  meetingId: string | null;
  data: JsonRecord;
  createdAt: Date | null;
  updatedAt: Date | null;
  deletedAt: Date | null;
}

export const insertTaskSchema = z.object({
  userId: z.string(),
  contactId: z.string().nullish(),
  dealId: z.string().nullish(),
  meetingId: z.string().nullish(),
  data: z.record(z.string(), z.unknown()).optional(),
});

export type InsertTask = z.infer<typeof insertTaskSchema>;

// ============================================================================
// DOCUMENTS
// ============================================================================

export interface Document {
  [key: string]: unknown;
  id: string;
  userId: string;
  filename: string;
  storagePath: string;
  mimeType: string | null;
  fileSize: number | null;
  description: string | null;
  docType: string | null;
  tags: string[] | null;
  processingStatus: DocumentStatus | null;
  processingError: string | null;
  chunkCount: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  deletedAt: Date | null;
}

export const insertDocumentSchema = z.object({
  userId: z.string(),
  filename: z.string(),
  storagePath: z.string(),
  mimeType: z.string().nullish(),
  fileSize: z.number().int().nullish(),
  description: z.string().nullish(),
  docType: z.string().nullish(),
  tags: z.array(z.string()).nullish(),
  processingStatus: z.enum(documentStatusValues).nullish(),
  processingError: z.string().nullish(),
  chunkCount: z.number().int().nullish(),
});

export type InsertDocument = z.infer<typeof insertDocumentSchema>;

// ============================================================================
// DOCUMENT CHUNKS
// ============================================================================

export interface DocumentChunk {
  [key: string]: unknown;
  id: string;
  documentId: string;
  userId: string;
  chunkIndex: number;
  content: string;
  metadata: JsonValue | null;
  tokenCount: number | null;
  embedding: number[] | null;
  searchVector: unknown;
  createdAt: Date | null;
  deletedAt: Date | null;
}

export const insertDocumentChunkSchema = z.object({
  documentId: z.string(),
  userId: z.string(),
  chunkIndex: z.number().int(),
  content: z.string(),
  metadata: z.unknown().nullish(),
  tokenCount: z.number().int().nullish(),
});

export type InsertDocumentChunk = z.infer<typeof insertDocumentChunkSchema>;

// ============================================================================
// NOTIFICATIONS
// ============================================================================

export interface Notification {
  [key: string]: unknown;
  id: string;
  userId: string;
  type: NotificationType;
  title: string | null;
  summary: string | null;
  data: JsonValue | null;
  emailSent: boolean | null;
  emailSentAt: Date | null;
  read: boolean | null;
  readAt: Date | null;
  createdAt: Date | null;
}

export const insertNotificationSchema = z.object({
  userId: z.string(),
  type: z.enum(notificationTypeValues),
  title: z.string().nullish(),
  summary: z.string().nullish(),
  data: z.unknown().nullish(),
  emailSent: z.boolean().nullish(),
  emailSentAt: z.union([z.date(), z.string()]).nullish(),
  read: z.boolean().nullish(),
  readAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertNotification = z.infer<typeof insertNotificationSchema>;

// ============================================================================
// EMAIL EXCLUSIONS
// ============================================================================

export interface EmailExclusion {
  [key: string]: unknown;
  id: string;
  userId: string;
  domain: string | null;
  email: string | null;
  reason: string | null;
  createdAt: Date | null;
}

export const insertEmailExclusionSchema = z.object({
  userId: z.string(),
  domain: z.string().nullish(),
  email: z.string().nullish(),
  reason: z.string().nullish(),
});

export type InsertEmailExclusion = z.infer<typeof insertEmailExclusionSchema>;

// ============================================================================
// INTELLIGENCE
// ============================================================================

export interface Intelligence {
  [key: string]: unknown;
  id: string;
  userId: string;
  entityType: string;
  entityId: string;
  intelType: IntelType;
  sourceUrl: string | null;
  sourceName: string | null;
  title: string;
  summary: string;
  rawData: JsonValue | null;
  relevanceScore: number;
  notified: boolean;
  gatheredAt: Date;
  embedding: number[] | null;
  searchVector: unknown;
  createdAt: Date | null;
  updatedAt: Date | null;
  deletedAt: Date | null;
}

export const insertIntelligenceSchema = z.object({
  userId: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  intelType: z.enum(intelTypeValues),
  sourceUrl: z.string().nullish(),
  sourceName: z.string().nullish(),
  title: z.string(),
  summary: z.string(),
  rawData: z.unknown().nullish(),
  relevanceScore: z.number().optional(),
  notified: z.boolean().optional(),
  gatheredAt: z.union([z.date(), z.string()]).optional(),
});

export type InsertIntelligence = z.infer<typeof insertIntelligenceSchema>;

// ============================================================================
// INTELLIGENCE BRIEFINGS
// ============================================================================

export interface IntelligenceBriefing {
  [key: string]: unknown;
  id: string;
  userId: string;
  entityType: string;
  entityId: string;
  briefing: JsonValue;
  generatedAt: Date;
  expiresAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export const insertIntelligenceBriefingSchema = z.object({
  userId: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  briefing: z.unknown(),
  generatedAt: z.union([z.date(), z.string()]).optional(),
  expiresAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertIntelligenceBriefing = z.infer<typeof insertIntelligenceBriefingSchema>;

// ============================================================================
// INBOUND WEBHOOK TOKENS
// ============================================================================

export interface InboundWebhookToken {
  [key: string]: unknown;
  id: string;
  userId: string;
  /** `sha256:<hex>` digest of the secret. The secret itself is shown once, at creation. */
  token: string;
  /** Last 8 characters of the secret, kept so a webhook can be told apart in a list. */
  tokenHint: string | null;
  label: string;
  isActive: boolean;
  createdAt: Date;
  lastUsedAt: Date | null;
  requestCount: number;
}

export const insertInboundWebhookTokenSchema = z.object({
  userId: z.string(),
  token: z.string(),
  label: z.string(),
  isActive: z.boolean().optional(),
  lastUsedAt: z.union([z.date(), z.string()]).nullish(),
  requestCount: z.number().int().optional(),
});

export type InsertInboundWebhookToken = z.infer<typeof insertInboundWebhookTokenSchema>;

// ============================================================================
// INBOUND QUEUE
// ============================================================================

export interface InboundQueue {
  [key: string]: unknown;
  id: string;
  userId: string;
  source: string;
  rawPayload: JsonValue;
  headers: JsonValue | null;
  status: string;
  processingNotes: string | null;
  recordsCreated: JsonValue | null;
  errorMessage: string | null;
  retryCount: number;
  webhookTokenId: string | null;
  createdAt: Date;
  processedAt: Date | null;
}

export const insertInboundQueueSchema = z.object({
  userId: z.string(),
  source: z.string().optional(),
  rawPayload: z.unknown(),
  headers: z.unknown().nullish(),
  status: z.string().optional(),
  processingNotes: z.string().nullish(),
  recordsCreated: z.unknown().nullish(),
  errorMessage: z.string().nullish(),
  retryCount: z.number().int().optional(),
  webhookTokenId: z.string().nullish(),
  processedAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertInboundQueue = z.infer<typeof insertInboundQueueSchema>;

// ============================================================================
// EMAIL SEND LOG
// ============================================================================

export interface EmailSendLog {
  [key: string]: unknown;
  id: string;
  userId: string;
  emailKey: string;
  emailType: string;
  source: string;
  status: string;
  payload: JsonValue | null;
  error: string | null;
  retryCount: number;
  createdAt: Date;
  sentAt: Date | null;
}

export const insertEmailSendLogSchema = z.object({
  userId: z.string(),
  emailKey: z.string(),
  emailType: z.string(),
  source: z.string(),
  status: z.string().optional(),
  payload: z.unknown().nullish(),
  error: z.string().nullish(),
  retryCount: z.number().int().optional(),
  sentAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertEmailSendLog = z.infer<typeof insertEmailSendLogSchema>;

// ============================================================================
// PROCESSED DRIVE FILES
// ============================================================================

export interface ProcessedDriveFile {
  [key: string]: unknown;
  id: string;
  userId: string;
  driveFileId: string;
  driveFilename: string;
  matchedMeetingId: string | null;
  processingStatus: string;
  processingNotes: string | null;
  recordsCreated: JsonValue | null;
  createdAt: Date;
  processedAt: Date | null;
}

export const insertProcessedDriveFileSchema = z.object({
  userId: z.string(),
  driveFileId: z.string(),
  driveFilename: z.string(),
  matchedMeetingId: z.string().nullish(),
  processingStatus: z.string().optional(),
  processingNotes: z.string().nullish(),
  recordsCreated: z.unknown().nullish(),
  processedAt: z.union([z.date(), z.string()]).nullish(),
});

export type InsertProcessedDriveFile = z.infer<typeof insertProcessedDriveFileSchema>;

// ============================================================================
// OAUTH CLIENTS
// ============================================================================

export interface OAuthClient {
  [key: string]: unknown;
  id: string;
  clientId: string;
  clientSecretHash: string | null;
  clientName: string;
  redirectUris: string[];
  grantTypes: string[];
  createdAt: Date;
}

export const insertOAuthClientSchema = z.object({
  clientId: z.string(),
  clientSecretHash: z.string().nullish(),
  clientName: z.string(),
  redirectUris: z.array(z.string()),
  grantTypes: z.array(z.string()).optional(),
});

export type InsertOAuthClient = z.infer<typeof insertOAuthClientSchema>;

// ============================================================================
// OAUTH AUTHORIZATION CODES
// ============================================================================

export interface OAuthAuthorizationCode {
  [key: string]: unknown;
  id: string;
  code: string;
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scopes: string[] | null;
  expiresAt: Date;
  used: boolean;
  createdAt: Date;
}

export const insertOAuthAuthorizationCodeSchema = z.object({
  code: z.string(),
  clientId: z.string(),
  userId: z.string(),
  redirectUri: z.string(),
  codeChallenge: z.string(),
  codeChallengeMethod: z.string().optional(),
  scopes: z.array(z.string()).nullish(),
  expiresAt: z.union([z.date(), z.string()]),
  used: z.boolean().optional(),
});

export type InsertOAuthAuthorizationCode = z.infer<typeof insertOAuthAuthorizationCodeSchema>;

// ============================================================================
// OAUTH ACCESS TOKENS
// ============================================================================

export interface OAuthAccessToken {
  [key: string]: unknown;
  id: string;
  accessToken: string;
  refreshToken: string | null;
  clientId: string;
  userId: string;
  scopes: string[] | null;
  expiresAt: Date;
  refreshExpiresAt: Date | null;
  revoked: boolean;
  createdAt: Date;
}

export const insertOAuthAccessTokenSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string().nullish(),
  clientId: z.string(),
  userId: z.string(),
  scopes: z.array(z.string()).nullish(),
  expiresAt: z.union([z.date(), z.string()]),
  refreshExpiresAt: z.union([z.date(), z.string()]).nullish(),
  revoked: z.boolean().optional(),
});

export type InsertOAuthAccessToken = z.infer<typeof insertOAuthAccessTokenSchema>;
