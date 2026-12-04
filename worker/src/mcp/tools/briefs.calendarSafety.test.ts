import { describe, expect, it } from "vitest";
import { classifyEmptyCalendarClaim, makesEmptyCalendarClaim } from "./briefs";

describe("Morning Brief delivery calendar safety", () => {
  it("recognizes zero-calendar claims in HTML and plain text", () => {
    expect(makesEmptyCalendarClaim("<p>No meetings scheduled today.</p>")).toBe(true);
    expect(makesEmptyCalendarClaim("0 meetings today")).toBe(true);
    expect(makesEmptyCalendarClaim("Calendar not verified")).toBe(false);
    expect(makesEmptyCalendarClaim("2 meetings today")).toBe(false);
  });
});

const CLAIM_PHRASES = ["no meetings", "no scheduled meetings", "0 meetings", "0 known meetings"];

describe("Morning Brief empty-calendar claim day scoping", () => {
  it("reports no claim when the body makes none", () => {
    expect(classifyEmptyCalendarClaim("6 known meetings today").scope).toBe("none");
  });

  it("scopes an explicit today claim to today", () => {
    expect(classifyEmptyCalendarClaim("No meetings today").scope).toBe("today_or_unscoped");
  });

  it("scopes an explicit tomorrow claim to tomorrow", () => {
    expect(classifyEmptyCalendarClaim("No meetings tomorrow").scope).toBe("tomorrow_only");
  });

  it("scopes a claim under a Tomorrow heading to tomorrow", () => {
    expect(
      classifyEmptyCalendarClaim("<h3>Tomorrow</h3><ul><li>No meetings scheduled</li></ul>").scope,
    ).toBe("tomorrow_only");
  });

  it("still scopes to tomorrow through heavier markup between heading and bullet", () => {
    const body =
      '<section class="brief-section" data-section="tomorrow" id="tomorrow-preview">' +
      "<h3>Tomorrow</h3><div class=\"section-body\"><div class=\"calendar-preview\">" +
      '<ul class="agenda-list"><li class="agenda-item">No meetings scheduled</li></ul>' +
      "</div></div></section>";
    expect(classifyEmptyCalendarClaim(body).scope).toBe("tomorrow_only");
  });

  it("scopes to tomorrow when today's section reports meetings", () => {
    expect(classifyEmptyCalendarClaim("You have 6 meetings today. No meetings tomorrow.").scope).toBe(
      "tomorrow_only",
    );
  });

  it("treats an unscoped claim as a claim about today", () => {
    expect(classifyEmptyCalendarClaim("You have no meetings.").scope).toBe("today_or_unscoped");
  });

  it("keeps a day-agnostic historical phrase in the strict scope", () => {
    expect(classifyEmptyCalendarClaim("Acme Corp: no meetings in the last 30 days").scope).toBe(
      "today_or_unscoped",
    );
  });

  it("takes the stricter scope when a body claims both days", () => {
    const body = "<h3>Today</h3><p>No meetings today.</p><h3>Tomorrow</h3><p>No meetings tomorrow.</p>";
    expect(classifyEmptyCalendarClaim(body).scope).toBe("today_or_unscoped");
  });

  it("uses the nearest day marker, not any marker in the window", () => {
    const body = "Today you closed two deals and sent four follow-ups. No meetings tomorrow.";
    expect(classifyEmptyCalendarClaim(body).scope).toBe("tomorrow_only");
  });

  it("keeps a weekday or date phrasing in the strict scope", () => {
    expect(classifyEmptyCalendarClaim("No meetings scheduled Sept 8").scope).toBe(
      "today_or_unscoped",
    );
  });

  it("handles an empty or whitespace-only body", () => {
    expect(classifyEmptyCalendarClaim("")).toEqual({ scope: "none", phrase: null });
    expect(classifyEmptyCalendarClaim("   ")).toEqual({ scope: "none", phrase: null });
  });

  it("never echoes tenant prose in the reported phrase", () => {
    const bodies = [
      "no  scheduled\nmeetings",
      "No\t\tMeetings",
      "0&nbsp;known   meetings",
      "No <b>meetings</b> tomorrow",
    ];
    for (const body of bodies) {
      const claim = classifyEmptyCalendarClaim(body);
      expect(claim.phrase).not.toBeNull();
      expect(CLAIM_PHRASES).toContain(claim.phrase);
    }
  });
});
