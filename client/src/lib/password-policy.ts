/**
 * Client-side mirror of this project's Supabase Auth password policy.
 *
 * These values must stay in sync with the GoTrue config for the CloseDeals
 * project. As configured today:
 *
 *   password_min_length          = 24
 *   password_required_characters = lowercase : uppercase : digits : symbols
 *   password_hibp_enabled        = true
 *
 * Validating here does not replace the server check, it only moves the error
 * to where the user is typing instead of surfacing a raw GoTrue message in a
 * toast after a failed round trip. GoTrue re-validates everything on submit.
 *
 * Symbol set is quoted verbatim from the Supabase password security docs:
 * "The allowed symbols are: !@#$%^&*()_+-=[]{};'\:"|<>?,./`~"
 * https://supabase.com/docs/guides/auth/password-security
 */

export const PASSWORD_MIN_LENGTH = 24;

/**
 * GoTrue rejects anything longer before it reaches bcrypt:
 *   const MaxPasswordLength = 72
 *   if len(password) > MaxPasswordLength { ... }
 * Go's len() on a string counts bytes, so this ceiling is 72 bytes even though
 * the API error message says "characters".
 */
export const PASSWORD_MAX_BYTES = 72;

export const PASSWORD_SYMBOLS = "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~";

const SYMBOL_SET = new Set(PASSWORD_SYMBOLS);

export interface PasswordRule {
  id: string;
  label: string;
  isSatisfied: (password: string) => boolean;
}

export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    id: "length",
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    isSatisfied: (password) => [...password].length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: "lowercase",
    label: "One lowercase letter",
    isSatisfied: (password) => /[a-z]/.test(password),
  },
  {
    id: "uppercase",
    label: "One uppercase letter",
    isSatisfied: (password) => /[A-Z]/.test(password),
  },
  {
    id: "digit",
    label: "One number",
    isSatisfied: (password) => /[0-9]/.test(password),
  },
  {
    id: "symbol",
    label: "One symbol",
    isSatisfied: (password) => [...password].some((char) => SYMBOL_SET.has(char)),
  },
];

export interface PasswordRuleResult {
  rule: PasswordRule;
  satisfied: boolean;
}

export interface PasswordEvaluation {
  results: PasswordRuleResult[];
  /** Null when the password satisfies every rule and fits within the byte ceiling. */
  error: string | null;
}

export function evaluatePassword(password: string): PasswordEvaluation {
  const results = PASSWORD_RULES.map((rule) => ({
    rule,
    satisfied: rule.isSatisfied(password),
  }));

  let error: string | null = null;

  if (results.some((result) => !result.satisfied)) {
    error = "Your password does not meet all of the requirements yet.";
  } else if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    // Deliberately vague about the exact ceiling: it is 72 UTF-8 bytes, so an
    // all-ASCII password gets 72 characters while emoji or accented letters
    // spend 2 to 4 bytes each. Naming a character count would be a lie for
    // anyone in the second group.
    error = `Password is too long. Try a shorter one, up to ${PASSWORD_MAX_BYTES} characters, or fewer if you use emoji or accented letters.`;
  }

  return { results, error };
}
