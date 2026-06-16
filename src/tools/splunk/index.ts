import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const querySchema = z.object({
  query: z.string().describe("Splunk search query (SPL)"),
  earliestTime: z.string().default("-1h").describe("Earliest time (e.g., -1h, -24h, -7d)"),
  latestTime: z.string().default("now").describe("Latest time"),
  maxResults: z.number().int().default(50).describe("Max results to return"),
});

const listIndexesSchema = z.object({});

type QueryParams = z.infer<typeof querySchema>;

function getSplunkConfig(): { baseUrl: string; headers: Record<string, string> } {
  const host = process.env.SPLUNK_HOST;
  const token = process.env.SPLUNK_TOKEN;
  if (!host || !token) throw new Error("SPLUNK_HOST and SPLUNK_TOKEN must be set");
  return {
    baseUrl: `${host}:${process.env.SPLUNK_PORT || "8089"}`,
    headers: { Authorization: `Bearer ${token}` },
  };
}

/**
 * Run a Splunk search
 */
@Tool({
  id: "splunk-search",
  name: "splunkSearch",
  description: "Execute a Splunk search query (SPL) and return results",
  category: "splunk",
  parameters: querySchema,
  envVars: ["SPLUNK_HOST", "SPLUNK_TOKEN"],
})
class SplunkSearchTool implements ToolHandler {
  @CatchErrors()
  async execute(args: QueryParams): Promise<string> {
    const { baseUrl, headers } = getSplunkConfig();

    // Create a search job
    const { data: jobData } = await axios.post(
      `${baseUrl}/services/search/jobs`,
      new URLSearchParams({
        search: args.query.startsWith("search") ? args.query : `search ${args.query}`,
        earliest_time: args.earliestTime,
        latest_time: args.latestTime,
        output_mode: "json",
      }),
      { headers, httpsAgent: undefined }
    );

    const sid = jobData.sid;

    // Wait for job to complete (poll)
    let done = false;
    for (let i = 0; i < 30; i++) {
      const { data: statusData } = await axios.get(
        `${baseUrl}/services/search/jobs/${sid}?output_mode=json`,
        { headers }
      );
      if (statusData.entry?.[0]?.content?.isDone) {
        done = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 1000));
    }

    if (!done) throw new Error("Splunk search timed out");

    // Get results
    const { data: results } = await axios.get(
      `${baseUrl}/services/search/jobs/${sid}/results?output_mode=json&count=${args.maxResults}`,
      { headers }
    );

    return JSON.stringify(results.results || [], null, 2);
  }
}

/**
 * List Splunk indexes
 */
@Tool({
  id: "splunk-list-indexes",
  name: "splunkListIndexes",
  description: "List available Splunk indexes",
  category: "splunk",
  parameters: listIndexesSchema,
  envVars: ["SPLUNK_HOST", "SPLUNK_TOKEN"],
})
class SplunkListIndexesTool implements ToolHandler {
  @CatchErrors()
  async execute(): Promise<string> {
    const { baseUrl, headers } = getSplunkConfig();
    const { data } = await axios.get(`${baseUrl}/services/data/indexes?output_mode=json`, { headers });

    const indexes = data.entry?.map((e: any) => ({
      name: e.name,
      totalEventCount: e.content?.totalEventCount,
      currentDBSizeMB: e.content?.currentDBSizeMB,
    }));
    return JSON.stringify(indexes, null, 2);
  }
}

export { SplunkListIndexesTool, SplunkSearchTool };

