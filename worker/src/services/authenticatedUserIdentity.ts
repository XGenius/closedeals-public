import { isFreemailDomain } from "./emailFilter";

export interface AuthenticatedUserIdentity {
  email: string;
  verified_internal_domains: string[];
}

function normalizeAuthenticatedEmail(value: unknown): { email: string; domain: string } | null {
  if (typeof value !== "string") return null;

  const email = value.trim().toLowerCase();
  const atIndex = email.indexOf("@");
  if (
    atIndex <= 0 ||
    atIndex !== email.lastIndexOf("@") ||
    atIndex === email.length - 1 ||
    /\s/.test(email)
  ) {
    return null;
  }

  const domain = email.slice(atIndex + 1);
  const labels = domain.split(".");
  if (
    labels.some(
      (label) =>
        !label ||
        !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
    )
  ) {
    return null;
  }

  return { email, domain };
}

/**
 * Return only identity that is backed by the authenticated application user.
 * A Company Hub website or company name is never evidence of an internal
 * domain. Consumer mailbox domains remain useful as the user's email but must
 * not classify other attendees as coworkers.
 */
export function buildAuthenticatedUserIdentity(
  authenticatedEmail: unknown,
): AuthenticatedUserIdentity | undefined {
  const normalized = normalizeAuthenticatedEmail(authenticatedEmail);
  if (!normalized) return undefined;

  return {
    email: normalized.email,
    verified_internal_domains: isFreemailDomain(normalized.domain)
      ? []
      : [normalized.domain],
  };
}
