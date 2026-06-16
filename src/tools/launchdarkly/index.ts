import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const listFlagsSchema = z.object({
  projectKey: z.string().describe("LaunchDarkly project key"),
  filter: z.string().optional().describe("Filter flags by key or name substring"),
  limit: z.number().int().default(20).describe("Max results"),
});

const getFlagSchema = z.object({
  projectKey: z.string().describe("LaunchDarkly project key"),
  flagKey: z.string().describe("Feature flag key"),
  env: z.string().optional().describe("Environment key for targeting info"),
});

type ListFlagsParams = z.infer<typeof listFlagsSchema>;
type GetFlagParams = z.infer<typeof getFlagSchema>;

function getLDHeaders(): Record<string, string> {
  const token = process.env.LAUNCHDARKLY_API_KEY;
  if (!token) throw new Error("LAUNCHDARKLY_API_KEY not set");
  return { Authorization: token };
}

const LD_API = "https://app.launchdarkly.com/api/v2";

/**
 * List LaunchDarkly feature flags
 */
@Tool({
  id: "launchdarkly-list-flags",
  name: "launchdarklyListFlags",
  description: "List feature flags in a LaunchDarkly project",
  category: "launchdarkly",
  parameters: listFlagsSchema,
  envVars: ["LAUNCHDARKLY_API_KEY"],
})
class LaunchDarklyListFlagsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ListFlagsParams): Promise<string> {
    const params: Record<string, string | number> = { limit: args.limit };
    if (args.filter) params.filter = `query contains ${args.filter}`;

    const { data } = await axios.get(`${LD_API}/flags/${args.projectKey}`, {
      headers: getLDHeaders(),
      params,
    });

    const flags = data.items?.map((f: any) => ({
      key: f.key,
      name: f.name,
      kind: f.kind,
      temporary: f.temporary,
      createdAt: f.creationDate,
    }));
    return JSON.stringify({ total: data.totalCount, flags }, null, 2);
  }
}

/**
 * Get LaunchDarkly flag details
 */
@Tool({
  id: "launchdarkly-get-flag",
  name: "launchdarklyGetFlag",
  description: "Get detailed information about a specific LaunchDarkly feature flag",
  category: "launchdarkly",
  parameters: getFlagSchema,
  envVars: ["LAUNCHDARKLY_API_KEY"],
})
class LaunchDarklyGetFlagTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetFlagParams): Promise<string> {
    const url = args.env
      ? `${LD_API}/flags/${args.projectKey}/${args.flagKey}?env=${args.env}`
      : `${LD_API}/flags/${args.projectKey}/${args.flagKey}`;

    const { data } = await axios.get(url, { headers: getLDHeaders() });

    const environments = data.environments
      ? Object.entries(data.environments).map(([key, env]: [string, any]) => ({
          key,
          on: env.on,
          lastModified: env.lastModified,
        }))
      : [];

    return JSON.stringify({
      key: data.key,
      name: data.name,
      kind: data.kind,
      description: data.description,
      temporary: data.temporary,
      variations: data.variations,
      environments,
    }, null, 2);
  }
}

export { LaunchDarklyGetFlagTool, LaunchDarklyListFlagsTool };

