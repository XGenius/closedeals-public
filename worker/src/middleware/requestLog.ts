/**
 * Request-log hygiene. Inbound webhook tokens ride in the URL path
 * (/v1/inbound/<token>) because most webhook senders can only be given a URL,
 * so the token must not be copied into log lines.
 */

/** Replace the token segment of an inbound webhook path with a placeholder. */
export function redactInboundToken(message: string): string {
  return message.replace(/(\/v1\/inbound\/)[^/?#\s]+/g, "$1[redacted]");
}
