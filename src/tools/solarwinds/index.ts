import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const queryNodesSchema = z.object({
  query: z.string().describe("SWIS query (SolarWinds Query Language) to execute"),
});

const getAlertsSchema = z.object({
  severity: z.string().optional().describe("Filter by severity (Critical, Warning, InformationalAlert)"),
  limit: z.number().int().default(25).describe("Max alerts to return"),
});

type QueryNodesParams = z.infer<typeof queryNodesSchema>;
type GetAlertsParams = z.infer<typeof getAlertsSchema>;

function getSolarWindsConfig(): { baseUrl: string; auth: { username: string; password: string } } {
  const url = process.env.SOLARWINDS_API_URL;
  const username = process.env.SOLARWINDS_USERNAME;
  const password = process.env.SOLARWINDS_PASSWORD;
  if (!url || !username || !password) throw new Error("SOLARWINDS_API_URL, SOLARWINDS_USERNAME, SOLARWINDS_PASSWORD must be set");
  return { baseUrl: url.replace(/\/$/, ""), auth: { username, password } };
}

/**
 * Execute a SWIS query against SolarWinds
 */
@Tool({
  id: "solarwinds-query",
  name: "solarwindsQuery",
  description: "Execute a SWIS (SolarWinds Information Service) query",
  category: "solarwinds",
  parameters: queryNodesSchema,
  envVars: ["SOLARWINDS_API_URL", "SOLARWINDS_USERNAME", "SOLARWINDS_PASSWORD"],
})
class SolarWindsQueryTool implements ToolHandler {
  @CatchErrors()
  async execute(args: QueryNodesParams): Promise<string> {
    const { baseUrl, auth } = getSolarWindsConfig();
    const { data } = await axios.get(`${baseUrl}/SolarWinds/InformationService/v3/Json/Query`, {
      auth,
      params: { query: args.query },
      httpsAgent: new (await import("https")).Agent({ rejectUnauthorized: false }),
    });
    return JSON.stringify({ results: data.results?.slice(0, 100) }, null, 2);
  }
}

/**
 * Get SolarWinds active alerts
 */
@Tool({
  id: "solarwinds-get-alerts",
  name: "solarwindsGetAlerts",
  description: "Get active alerts from SolarWinds",
  category: "solarwinds",
  parameters: getAlertsSchema,
  envVars: ["SOLARWINDS_API_URL", "SOLARWINDS_USERNAME", "SOLARWINDS_PASSWORD"],
})
class SolarWindsGetAlertsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetAlertsParams): Promise<string> {
    const { baseUrl, auth } = getSolarWindsConfig();
    let query = `SELECT TOP ${args.limit} AlertActive.AlertObjectID, AlertActive.TriggeredDateTime, AlertConfigurations.Name, AlertActive.Severity FROM Orion.AlertActive INNER JOIN Orion.AlertConfigurations ON AlertActive.AlertID = AlertConfigurations.AlertID`;
    if (args.severity) {
      query += ` WHERE AlertActive.Severity = '${args.severity.replace(/'/g, "''")}'`;
    }
    query += " ORDER BY AlertActive.TriggeredDateTime DESC";

    const { data } = await axios.get(`${baseUrl}/SolarWinds/InformationService/v3/Json/Query`, {
      auth,
      params: { query },
      httpsAgent: new (await import("https")).Agent({ rejectUnauthorized: false }),
    });
    return JSON.stringify({ alerts: data.results }, null, 2);
  }
}

export { SolarWindsGetAlertsTool, SolarWindsQueryTool };

