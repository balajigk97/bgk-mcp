import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const listIncidentsSchema = z.object({
  statuses: z.array(z.string()).default(["triggered", "acknowledged"]).describe("Filter by status"),
  limit: z.number().int().min(1).max(100).default(25).describe("Max results"),
});

const getIncidentSchema = z.object({
  incidentId: z.string().describe("PagerDuty incident ID"),
});

const listServicesSchema = z.object({
  limit: z.number().int().min(1).max(100).default(25).describe("Max results"),
});

type ListIncidentsParams = z.infer<typeof listIncidentsSchema>;
type GetIncidentParams = z.infer<typeof getIncidentSchema>;
type ListServicesParams = z.infer<typeof listServicesSchema>;

function getPDHeaders(): Record<string, string> {
  const token = process.env.PAGERDUTY_API_KEY;
  if (!token) throw new Error("PAGERDUTY_API_KEY not set");
  return { Authorization: `Token token=${token}`, "Content-Type": "application/json" };
}

const PD_API = "https://api.pagerduty.com";

/**
 * List PagerDuty incidents
 */
@Tool({
  id: "pagerduty-list-incidents",
  name: "pagerdutyListIncidents",
  description: "List PagerDuty incidents filtered by status",
  category: "pagerduty",
  parameters: listIncidentsSchema,
  envVars: ["PAGERDUTY_API_KEY"],
})
class PagerDutyListIncidentsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ListIncidentsParams): Promise<string> {
    const { data } = await axios.get(`${PD_API}/incidents`, {
      headers: getPDHeaders(),
      params: { "statuses[]": args.statuses, limit: args.limit, sort_by: "created_at:desc" },
    });
    const incidents = data.incidents?.map((i: any) => ({
      id: i.id,
      title: i.title,
      status: i.status,
      urgency: i.urgency,
      service: i.service?.summary,
      createdAt: i.created_at,
      assignees: i.assignments?.map((a: any) => a.assignee?.summary),
    }));
    return JSON.stringify(incidents, null, 2);
  }
}

/**
 * Get PagerDuty incident details
 */
@Tool({
  id: "pagerduty-get-incident",
  name: "pagerdutyGetIncident",
  description: "Get detailed information about a specific PagerDuty incident",
  category: "pagerduty",
  parameters: getIncidentSchema,
  envVars: ["PAGERDUTY_API_KEY"],
})
class PagerDutyGetIncidentTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetIncidentParams): Promise<string> {
    const { data } = await axios.get(`${PD_API}/incidents/${args.incidentId}`, {
      headers: getPDHeaders(),
    });
    const i = data.incident;
    return JSON.stringify({
      id: i.id,
      title: i.title,
      status: i.status,
      urgency: i.urgency,
      service: i.service?.summary,
      escalationPolicy: i.escalation_policy?.summary,
      createdAt: i.created_at,
      resolvedAt: i.resolved_at,
      description: i.description,
      teams: i.teams?.map((t: any) => t.summary),
    }, null, 2);
  }
}

/**
 * List PagerDuty services
 */
@Tool({
  id: "pagerduty-list-services",
  name: "pagerdutyListServices",
  description: "List PagerDuty services",
  category: "pagerduty",
  parameters: listServicesSchema,
  envVars: ["PAGERDUTY_API_KEY"],
})
class PagerDutyListServicesTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ListServicesParams): Promise<string> {
    const { data } = await axios.get(`${PD_API}/services`, {
      headers: getPDHeaders(),
      params: { limit: args.limit },
    });
    const services = data.services?.map((s: any) => ({
      id: s.id,
      name: s.name,
      status: s.status,
      escalationPolicy: s.escalation_policy?.summary,
      teams: s.teams?.map((t: any) => t.summary),
    }));
    return JSON.stringify(services, null, 2);
  }
}

export { PagerDutyGetIncidentTool, PagerDutyListIncidentsTool, PagerDutyListServicesTool };

