import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const queryMetricsSchema = z.object({
  query: z.string().describe("Datadog metrics query (e.g., avg:system.cpu.user{*})"),
  from: z.number().describe("Start time as Unix epoch seconds"),
  to: z.number().describe("End time as Unix epoch seconds"),
});

const listMonitorsSchema = z.object({
  name: z.string().optional().describe("Filter monitors by name"),
  tags: z.string().optional().describe("Comma-separated tags to filter by"),
});

const searchHostsSchema = z.object({
  filter: z.string().optional().describe("Search filter query"),
  count: z.number().int().default(10).describe("Number of hosts to return"),
});

type QueryMetricsParams = z.infer<typeof queryMetricsSchema>;
type ListMonitorsParams = z.infer<typeof listMonitorsSchema>;
type SearchHostsParams = z.infer<typeof searchHostsSchema>;

function getDatadogConfig(): { apiUrl: string; headers: Record<string, string> } {
  const apiKey = process.env.DATADOG_API_KEY;
  const appKey = process.env.DATADOG_APP_KEY;
  if (!apiKey || !appKey) throw new Error("DATADOG_API_KEY and DATADOG_APP_KEY must be set");

  const site = process.env.DATADOG_SITE || "datadoghq.com";
  return {
    apiUrl: `https://api.${site}`,
    headers: { "DD-API-KEY": apiKey, "DD-APPLICATION-KEY": appKey },
  };
}

/**
 * Query Datadog metrics
 */
@Tool({
  id: "datadog-query-metrics",
  name: "datadogQueryMetrics",
  description: "Query Datadog metrics time series data",
  category: "datadog",
  parameters: queryMetricsSchema,
  envVars: ["DATADOG_API_KEY", "DATADOG_APP_KEY"],
})
class DatadogQueryMetricsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: QueryMetricsParams): Promise<string> {
    const { apiUrl, headers } = getDatadogConfig();
    const { data } = await axios.get(`${apiUrl}/api/v1/query`, {
      headers,
      params: { query: args.query, from: args.from, to: args.to },
    });
    return JSON.stringify(data, null, 2);
  }
}

/**
 * List Datadog monitors
 */
@Tool({
  id: "datadog-list-monitors",
  name: "datadogListMonitors",
  description: "List Datadog monitors with optional filters",
  category: "datadog",
  parameters: listMonitorsSchema,
  envVars: ["DATADOG_API_KEY", "DATADOG_APP_KEY"],
})
class DatadogListMonitorsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ListMonitorsParams): Promise<string> {
    const { apiUrl, headers } = getDatadogConfig();
    const params: Record<string, string> = {};
    if (args.name) params.name = args.name;
    if (args.tags) params.monitor_tags = args.tags;

    const { data } = await axios.get(`${apiUrl}/api/v1/monitor`, { headers, params });
    const monitors = (data as any[]).slice(0, 20).map((m) => ({
      id: m.id,
      name: m.name,
      type: m.type,
      status: m.overall_state,
      message: m.message?.substring(0, 100),
    }));
    return JSON.stringify(monitors, null, 2);
  }
}

/**
 * Search Datadog hosts
 */
@Tool({
  id: "datadog-search-hosts",
  name: "datadogSearchHosts",
  description: "Search for hosts in Datadog infrastructure",
  category: "datadog",
  parameters: searchHostsSchema,
  envVars: ["DATADOG_API_KEY", "DATADOG_APP_KEY"],
})
class DatadogSearchHostsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: SearchHostsParams): Promise<string> {
    const { apiUrl, headers } = getDatadogConfig();
    const params: Record<string, string | number> = { count: args.count };
    if (args.filter) params.filter = args.filter;

    const { data } = await axios.get(`${apiUrl}/api/v1/hosts`, { headers, params });
    const hosts = data.host_list?.map((h: any) => ({
      name: h.name,
      up: h.is_muted === false,
      apps: h.apps,
      lastReported: h.last_reported_time,
    }));
    return JSON.stringify({ total: data.total_matching, hosts }, null, 2);
  }
}

export { DatadogListMonitorsTool, DatadogQueryMetricsTool, DatadogSearchHostsTool };

