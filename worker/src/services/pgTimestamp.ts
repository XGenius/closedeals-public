/**
 * pgTimestamp.ts
 *
 * One parser for the timestamp strings PostgREST returns.
 *
 * Two shapes reach us and BOTH mis-parse if handed straight to Date.parse:
 *
 * 1. `timestamp without time zone` comes back with no offset
 *    ("2026-06-14T20:00:00"). ECMAScript parses an offset-less date-TIME as
 *    LOCAL time, so the instant read depends on the runtime's timezone.
 * 2. `timestamptz` comes back space-separated ("2027-01-15 08:00:00+00").
 *    That form is outside the ECMAScript Date Time String Format; V8 accepts
 *    it as a non-standard extension, but nothing guarantees a future runtime
 *    will, and a silent NaN here reads as "these instants differ".
 *
 * Normalizing both to an explicit-offset ISO string makes the reading
 * runtime-TZ-independent and keeps it off the implementation-defined path.
 *
 */

/**
 * Parse a Postgres/PostgREST timestamp to epoch milliseconds, or null when the
 * value is empty or genuinely unparseable.
 */
export function parsePgTimestampMs(value: string): number | null {
  if (!value) return null;

  const s = value.replace(" ", "T");
  const tIndex = s.indexOf("T");
  if (tIndex === -1) {
    // Date-only. ECMAScript already reads a date-ONLY form as UTC, so there is
    // nothing to normalize.
    const dateOnlyMs = Date.parse(s);
    return Number.isNaN(dateOnlyMs) ? null : dateOnlyMs;
  }

  const time = s.slice(tIndex + 1);
  let normalized: string;

  if (/[zZ]$/.test(time)) {
    normalized = s;
  } else {
    // Postgres writes a MINUTE-LESS offset when the minutes are zero
    // ("...18:33:36.00912+00"), which is not the "+HH:MM" the ECMAScript format
    // requires. Expand it. Matching against the time portion only, so the
    // "-14" ending a date like "2026-06-14" is never mistaken for an offset.
    const offset = /([+-])(\d{2})(?::?(\d{2}))?$/.exec(time);
    normalized = offset
      ? s.slice(0, tIndex + 1) +
        time.slice(0, offset.index) +
        `${offset[1]}${offset[2]}:${offset[3] ?? "00"}`
      : // No marker at all: `timestamp without time zone`, which is UTC here.
        `${s}Z`;
  }

  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Convert a timestamp that may arrive as a real Date object OR as the bare
 * Postgres string PostgREST returns, to epoch milliseconds.
 *
 * toCamel() in mapper.ts only renames keys; it does not hydrate Date objects.
 * At runtime the field is always a string even though the TypeScript type says
 * Date | null. This helper accepts both so callers never break if the mapper is
 * later extended to do hydration, and so that test code using real Date objects
 * keeps working alongside the string-form production cases.
 *
 * Returns null for null, undefined, empty string, or a string that cannot be
 * parsed rather than producing NaN, which would silently corrupt downstream math.
 */
export function toEpochMs(value: Date | string | null | undefined): number | null {
  if (value == null) return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (typeof value === "string" && value) return parsePgTimestampMs(value);
  return null;
}
