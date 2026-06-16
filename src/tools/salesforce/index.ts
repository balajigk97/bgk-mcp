import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const queryObjectsSchema = z.object({
  objectType: z.string().describe("Salesforce object type (e.g., Account, Contact, Lead, Opportunity)"),
  query: z.string().describe("SOQL query to execute"),
});

const getObjectSchema = z.object({
  objectType: z.string().describe("Salesforce object type"),
  objectId: z.string().describe("Salesforce record ID"),
  fields: z.array(z.string()).optional().describe("Specific fields to retrieve"),
});

type QueryObjectsParams = z.infer<typeof queryObjectsSchema>;
type GetObjectParams = z.infer<typeof getObjectSchema>;

async function getSFConfig(): Promise<{ instanceUrl: string; accessToken: string }> {
  const instanceUrl = process.env.SALESFORCE_INSTANCE_URL;
  const accessToken = process.env.SALESFORCE_ACCESS_TOKEN;

  if (instanceUrl && accessToken) {
    return { instanceUrl, accessToken };
  }

  // OAuth flow if direct token not available
  const clientId = process.env.SALESFORCE_CLIENT_ID;
  const clientSecret = process.env.SALESFORCE_CLIENT_SECRET;
  const username = process.env.SALESFORCE_USERNAME;
  const password = process.env.SALESFORCE_PASSWORD;

  if (!clientId || !clientSecret || !username || !password) {
    throw new Error("SALESFORCE_ACCESS_TOKEN or SALESFORCE_CLIENT_ID/SECRET/USERNAME/PASSWORD must be set");
  }

  const { data } = await axios.post(
    `${instanceUrl || "https://login.salesforce.com"}/services/oauth2/token`,
    new URLSearchParams({
      grant_type: "password",
      client_id: clientId,
      client_secret: clientSecret,
      username,
      password,
    })
  );

  return { instanceUrl: data.instance_url, accessToken: data.access_token };
}

/**
 * Execute a SOQL query
 */
@Tool({
  id: "salesforce-query",
  name: "salesforceQuery",
  description: "Execute a SOQL query against Salesforce",
  category: "salesforce",
  parameters: queryObjectsSchema,
  envVars: ["SALESFORCE_ACCESS_TOKEN"],
})
class SalesforceQueryTool implements ToolHandler {
  @CatchErrors()
  async execute(args: QueryObjectsParams): Promise<string> {
    const { instanceUrl, accessToken } = await getSFConfig();
    const { data } = await axios.get(
      `${instanceUrl}/services/data/v59.0/query`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { q: args.query },
      }
    );
    return JSON.stringify({
      totalSize: data.totalSize,
      records: data.records?.slice(0, 50),
    }, null, 2);
  }
}

/**
 * Get a Salesforce object by ID
 */
@Tool({
  id: "salesforce-get-object",
  name: "salesforceGetObject",
  description: "Get a specific Salesforce object record by ID",
  category: "salesforce",
  parameters: getObjectSchema,
  envVars: ["SALESFORCE_ACCESS_TOKEN"],
})
class SalesforceGetObjectTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetObjectParams): Promise<string> {
    const { instanceUrl, accessToken } = await getSFConfig();
    const fieldsParam = args.fields ? `?fields=${args.fields.join(",")}` : "";
    const { data } = await axios.get(
      `${instanceUrl}/services/data/v59.0/sobjects/${args.objectType}/${args.objectId}${fieldsParam}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    return JSON.stringify(data, null, 2);
  }
}

export { SalesforceGetObjectTool, SalesforceQueryTool };

