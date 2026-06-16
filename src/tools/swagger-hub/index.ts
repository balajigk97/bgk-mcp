import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const searchApisSchema = z.object({
  query: z.string().describe("Search query for API specs"),
  owner: z.string().optional().describe("API owner/organization"),
  limit: z.number().int().default(10).describe("Max results"),
});

const getSpecSchema = z.object({
  owner: z.string().describe("API owner"),
  api: z.string().describe("API name"),
  version: z.string().optional().describe("API version (defaults to latest)"),
});

type SearchApisParams = z.infer<typeof searchApisSchema>;
type GetSpecParams = z.infer<typeof getSpecSchema>;

const SWAGGERHUB_API = "https://api.swaggerhub.com";

function getHeaders(): Record<string, string> {
  const key = process.env.SWAGGER_HUB_API_KEY;
  if (!key) throw new Error("SWAGGER_HUB_API_KEY must be set");
  return { Authorization: key };
}

/**
 * Search SwaggerHub APIs
 */
@Tool({
  id: "swaggerhub-search",
  name: "swaggerhubSearch",
  description: "Search for OpenAPI specifications on SwaggerHub",
  category: "swagger-hub",
  parameters: searchApisSchema,
  envVars: ["SWAGGER_HUB_API_KEY"],
})
class SwaggerHubSearchTool implements ToolHandler {
  @CatchErrors()
  async execute(args: SearchApisParams): Promise<string> {
    const params: Record<string, string | number> = {
      query: args.query,
      limit: args.limit,
    };
    if (args.owner) params.owner = args.owner;

    const { data } = await axios.get(`${SWAGGERHUB_API}/specs`, {
      headers: getHeaders(),
      params,
    });

    const apis = data.apis?.map((a: any) => ({
      name: a.name,
      owner: a.owner,
      description: a.description,
      url: a.url,
      versions: a.versions,
    }));
    return JSON.stringify({ totalCount: data.totalCount, apis }, null, 2);
  }
}

/**
 * Get a specific OpenAPI spec from SwaggerHub
 */
@Tool({
  id: "swaggerhub-get-spec",
  name: "swaggerhubGetSpec",
  description: "Get a specific OpenAPI specification from SwaggerHub",
  category: "swagger-hub",
  parameters: getSpecSchema,
  envVars: ["SWAGGER_HUB_API_KEY"],
})
class SwaggerHubGetSpecTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetSpecParams): Promise<string> {
    const versionPath = args.version ? `/${args.version}` : "";
    const { data } = await axios.get(
      `${SWAGGERHUB_API}/apis/${args.owner}/${args.api}${versionPath}`,
      { headers: getHeaders() }
    );
    return JSON.stringify(data, null, 2);
  }
}

export { SwaggerHubGetSpecTool, SwaggerHubSearchTool };

