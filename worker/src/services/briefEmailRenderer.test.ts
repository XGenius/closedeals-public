import { describe, expect, it } from "vitest";

import { renderBrandedCoworkMorningBriefEmail } from "./briefEmailRenderer";

const OPTIONS = {
  subject: "Morning brief - 2026-08-27",
  recipientEmail: "seller@example.com",
  dateLabel: "Thursday, August 27, 2026",
};

describe("renderBrandedCoworkMorningBriefEmail", () => {
  it("replaces model-authored dark colors with readable brand colors", () => {
    const rendered = renderBrandedCoworkMorningBriefEmail({
      ...OPTIONS,
      htmlBody: `
        <div style="color: #2b2b2b; background: #111827">
          <h2 style="color:#2b2b2b;border-bottom:1px solid #f5c518">Today's priorities</h2>
          <p style="color: rgb(43, 43, 43)">Follow up with Acme.</p>
        </div>
      `,
    });

    expect(rendered.html).not.toMatch(/#2b2b2b|rgb\(43,\s*43,\s*43\)|#f5c518/i);
    expect(rendered.html).toContain(`<div style="color:#E5E7EB;">`);
    expect(rendered.html).toContain(`<h2 style="color:#FFFFFF;`);
    expect(rendered.html).toContain(`<p style="color:#E5E7EB;`);
    expect(rendered.html).toContain("Follow up with Acme.");
  });

  it("keeps semantic body markup and only safe link destinations", () => {
    const rendered = renderBrandedCoworkMorningBriefEmail({
      ...OPTIONS,
      htmlBody: `
        <ul class="summary" style="color:black">
          <li data-contact="1"><strong>Acme</strong></li>
        </ul>
        <a href="https://example.com/deal" onclick="steal()">Open deal</a>
        <a href="java&#x73;cript:alert(1)">Unsafe link</a>
      `,
    });

    expect(rendered.html).toContain("<ul style=");
    expect(rendered.html).toContain("<li style=");
    expect(rendered.html).toContain("<strong style=");
    expect(rendered.html).toContain('href="https://example.com/deal"');
    expect(rendered.html).toContain('href="#"');
    expect(rendered.html).not.toContain("onclick");
    expect(rendered.html).not.toContain("data-contact");
    expect(rendered.html).not.toContain('class="summary"');
  });

  it("drops active or hidden containers with their contents", () => {
    const rendered = renderBrandedCoworkMorningBriefEmail({
      ...OPTIONS,
      htmlBody: `
        <html><head><style>p { color: black }</style></head><body>
          <p>Visible summary</p>
          <script>alert("script marker")</script>
          <iframe srcdoc="iframe marker"></iframe>
          <svg><foreignObject>svg marker</foreignObject></svg>
          <form action="https://example.com"><button>form marker</button></form>
          <script/>self-closing script marker
        </body></html>
      `,
    });

    expect(rendered.html).toContain("Visible summary");
    expect(rendered.html).not.toMatch(
      /script marker|iframe marker|svg marker|form marker|self-closing script marker/,
    );
    expect(rendered.text).toBe(
      [
        `CLOSEDEALS MORNING BRIEF - ${OPTIONS.dateLabel}`,
        "",
        "Visible summary",
        "",
        "---",
        `Sent by CloseDeals to ${OPTIONS.recipientEmail}`,
      ].join("\n"),
    );
  });

  it("balances malformed table markup without emitting stray closing tags", () => {
    const rendered = renderBrandedCoworkMorningBriefEmail({
      ...OPTIONS,
      htmlBody: `</td></tr></table><table style="color:#2b2b2b"><tr><th scope="col">Deal</th><td colspan="2" onclick="steal()">Acme`,
    });

    expect(rendered.html).toContain(
      '<table style="color:#E5E7EB;width:100%;border-collapse:collapse;"><tr><th scope="col" style="color:#FFFFFF;',
    );
    expect(rendered.html).toContain('<td colspan="2" style="color:#E5E7EB;');
    expect(rendered.html).toContain("Acme</td></tr></table>");
    expect(rendered.html).not.toContain("onclick");
    expect(rendered.html).not.toContain("#2b2b2b");
  });
});
