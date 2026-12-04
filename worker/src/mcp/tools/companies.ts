/**
 * MCP Tools: Companies
 */
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { storage } from "../../storage";
import { isFreemailDomain } from "../../services/emailFilter";

export function registerCompanyTools(server: McpServer, userId: string) {
  server.registerTool(
    "upsert_company",
    {
      title: "Create or Update Company",
      annotations: { title: "Create or Update Company", readOnlyHint: false, destructiveHint: true, openWorldHint: false },
      description:
        "Find a company by domain or create a new one. If a company with the given " +
        "domain exists, updates it with the provided fields. If not, creates a new company.",
      inputSchema: z.object({
        data: z.record(z.string(), z.unknown()).describe(
          "Company data as key-value pairs. Common fields: name, domain, industry, size, " +
          "description, status (active/churned/prospect/inactive), website, founded_year, " +
          "employee_count, revenue_range, tech_stack (array). Any additional fields are accepted."
        ),
      }),
    },
    async (args) => {
      try {
        const companyData = args.data as Record<string, unknown>;
        const domain = companyData.domain as string | undefined;

        if (!domain) {
          return {
            content: [{ type: "text" as const, text: "Error: data.domain is required to upsert a company" }],
            isError: true,
          };
        }

        if (isFreemailDomain(domain)) {
          return {
            content: [{ type: "text" as const, text: `Skipped: '${domain}' is a freemail provider. Contacts with freemail addresses should not have company records.` }],
            isError: true,
          };
        }

        const existing = await storage.getCompanyByDomain(userId, domain);

        if (existing) {
          const updated = await storage.updateCompany(existing.id, userId, {
            data: companyData,
          });
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify({
                  action: "updated",
                  company: { id: updated.id, ...updated.data as Record<string, unknown>, lastActivityAt: updated.lastActivityAt, createdAt: updated.createdAt },
                }, null, 2),
              },
            ],
          };
        }

        const company = await storage.createCompany({
          userId,
          data: companyData,
        });
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                action: "created",
                company: { id: company.id, ...company.data as Record<string, unknown>, lastActivityAt: company.lastActivityAt, createdAt: company.createdAt },
              }, null, 2),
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
