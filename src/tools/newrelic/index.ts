import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const nrqlQuerySchema = z.object({
  accountId: z.string().describe("New Relic account ID"),
  query: z.string().describe("NRQL query to execute"),
});

const listEntitiesSchema = z.object({
  name: z.string().optional().describe("Entity name filter"),
  type: z.string().optional().describe("Entity type (APPLICATION, HOST, etc.)"),
  limit: z.number().int().default(25).describe("Max results"),
});

const getEntitySchema = z.object({
  guid: z.string().describe("New Relic entity GUID"),
});

type NrqlQueryParams = z.infer<typeof nrqlQuerySchema>;
type ListEntitiesParams = z.infer<typeof listEntitiesSchema>;
type GetEntityParams = z.infer<typeof getEntitySchema>;

function getNRHeaders(): Record<string, string> {
  const apiKey = process.env.NEW_RELIC_API_KEY;
  if (!apiKey) throw new Error("NEW_RELIC_API_KEY not set");
  return { "Api-Key": apiKey, "Content-Type": "application/json" };
}

const NR_API = "https://api.newrelic.com";

/**
 * Execute a NRQL query
 */
@Tool({
  id: "newrelic-nrql-query",
  name: "newrelicNrqlQuery",
  description: "Execute a NRQL query against New Relic",
  category: "newrelic",
  parameters: nrqlQuerySchema,
  envVars: ["NEW_RELIC_API_KEY"],
})
class NewRelicNrqlQueryTool implements ToolHandler {
  @CatchErrors()
  async execute(args: NrqlQueryParams): Promise<string> {
    const graphqlQuery = `{
      actor {
        account(id: ${args.accountId}) {
          nrql(query: "${args.query.replace(/"/g, '\\"')}") {
            results
          }
        }
      }
    }`;

    const { data } = await axios.post(
      `${NR_API}/graphql`,
      { query: graphqlQuery },
      { headers: getNRHeaders() }
    );

    const results = data?.data?.actor?.account?.nrql?.results;
    return JSON.stringify(results, null, 2);
  }
}

/**
 * List New Relic entities
 */
@Tool({
  id: "newrelic-list-entities",
  name: "newrelicListEntities",
  description: "Search and list New Relic entities (applications, hosts, etc.)",
  category: "newrelic",
  parameters: listEntitiesSchema,
  envVars: ["NEW_RELIC_API_KEY"],
})
class NewRelicListEntitiesTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ListEntitiesParams): Promise<string> {
    const conditions: string[] = [];
    if (args.name) conditions.push(`name LIKE '${args.name}'`);
    if (args.type) conditions.push(`type = '${args.type}'`);

    const query = conditions.length > 0
      ? `{actor { entitySearch(query: "${conditions.join(" AND ")}") { results(cursor: null) { entities { guid name type alertSeverity reporting } } } } }`
      : `{actor { entitySearch(query: "reporting = true") { results(cursor: null) { entities { guid name type alertSeverity reporting } } } } }`;

    const { data } = await axios.post(
      `${NR_API}/graphql`,
      { query },
      { headers: getNRHeaders() }
    );

    const entities = data?.data?.actor?.entitySearch?.results?.entities?.slice(0, args.limit);
    return JSON.stringify(entities, null, 2);
  }
}

/**
 * Get New Relic entity details
 */
@Tool({
  id: "newrelic-get-entity",
  name: "newrelicGetEntity",
  description: "Get detailed information about a specific New Relic entity",
  category: "newrelic",
  parameters: getEntitySchema,
  envVars: ["NEW_RELIC_API_KEY"],
})
class NewRelicGetEntityTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetEntityParams): Promise<string> {
    const query = `{actor { entity(guid: "${args.guid}") { guid name type accountId alertSeverity reporting ... on ApmApplicationEntity { language settings { appApdexThreshold } runningAgentVersions { minVersion maxVersion } } } } }`;

    const { data } = await axios.post(
      `${NR_API}/graphql`,
      { query },
      { headers: getNRHeaders() }
    );

    return JSON.stringify(data?.data?.actor?.entity, null, 2);
  }
}

export { NewRelicGetEntityTool, NewRelicListEntitiesTool, NewRelicNrqlQueryTool };

