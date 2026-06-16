import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const querySchema = z.object({
  account: z.string().describe("Snowflake account identifier"),
  warehouse: z.string().describe("Warehouse to use"),
  database: z.string().describe("Database name"),
  schema: z.string().default("PUBLIC").describe("Schema name"),
  query: z.string().describe("SQL query to execute"),
});

type QueryParams = z.infer<typeof querySchema>;

/**
 * Execute a Snowflake SQL query via REST API
 */
@Tool({
  id: "snowflake-query",
  name: "snowflakeQuery",
  description: "Execute a SQL query against Snowflake data warehouse",
  category: "snowflake",
  parameters: querySchema,
  envVars: ["SNOWFLAKE_USER", "SNOWFLAKE_PASSWORD"],
})
class SnowflakeQueryTool implements ToolHandler {
  @CatchErrors()
  async execute(args: QueryParams): Promise<string> {
    const user = process.env.SNOWFLAKE_USER;
    const password = process.env.SNOWFLAKE_PASSWORD;
    if (!user || !password) throw new Error("SNOWFLAKE_USER and SNOWFLAKE_PASSWORD must be set");

    const baseUrl = `https://${args.account}.snowflakecomputing.com`;

    // Authenticate
    const authResp = await axios.post(`${baseUrl}/session/v1/login-request`, {
      data: {
        LOGIN_NAME: user,
        PASSWORD: password,
        ACCOUNT_NAME: args.account,
      },
    });

    const token = authResp.data?.data?.token;
    if (!token) throw new Error("Snowflake authentication failed");

    // Execute query
    const { data } = await axios.post(
      `${baseUrl}/api/v2/statements`,
      {
        statement: args.query,
        warehouse: args.warehouse,
        database: args.database,
        schema: args.schema,
        timeout: 60,
      },
      { headers: { Authorization: `Snowflake Token="${token}"` } }
    );

    return JSON.stringify({
      status: data.status,
      rowCount: data.resultSetMetaData?.numRows,
      columns: data.resultSetMetaData?.rowType?.map((c: any) => c.name),
      data: data.data?.slice(0, 100),
    }, null, 2);
  }
}

export { SnowflakeQueryTool };

