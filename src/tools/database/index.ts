import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler, ToolResult } from "../../types/index.js";

const querySchema = z.object({
  connectionString: z.string().optional().describe("Database connection string (or uses DATABASE_URL env)"),
  query: z.string().describe("SQL query to execute"),
  params: z.array(z.unknown()).optional().describe("Query parameters for prepared statements"),
});

type QueryParams = z.infer<typeof querySchema>;

/**
 * Execute SQL queries against a PostgreSQL database
 */
@Tool({
  id: "db-query",
  name: "dbQuery",
  description: "Execute a SQL query against a PostgreSQL database. Supports parameterized queries for safety.",
  category: "database",
  schema: querySchema,
})
class DbQueryTool implements ToolHandler {
  @CatchErrors()
  async execute(params: unknown): Promise<ToolResult> {
    const { connectionString, query, params: queryParams } = params as QueryParams;
    const connStr = connectionString || process.env.DATABASE_URL;

    if (!connStr) {
      return {
        content: [
          {
            type: "text",
            text: "No database connection string provided. Set DATABASE_URL in .env or pass connectionString parameter.",
          },
        ],
        isError: true,
      };
    }

    // Prevent destructive operations without explicit opt-in
    const upperQuery = query.trim().toUpperCase();
    if (upperQuery.startsWith("DROP") || upperQuery.startsWith("TRUNCATE") || upperQuery.startsWith("DELETE")) {
      if (!query.includes("--allow-destructive")) {
        return {
          content: [
            {
              type: "text",
              text: "Destructive operation blocked. Add '--allow-destructive' comment to the query to confirm.",
            },
          ],
          isError: true,
        };
      }
    }

    // Dynamic import to avoid requiring pg when not using database tools
    const { default: pg } = await import("pg");
    const client = new pg.Client({ connectionString: connStr });

    try {
      await client.connect();
      const result = await client.query(query, queryParams || []);

      const output = {
        rowCount: result.rowCount,
        rows: result.rows,
        fields: result.fields?.map((f: { name: string; dataTypeID: number }) => ({
          name: f.name,
          dataTypeID: f.dataTypeID,
        })),
      };

      return {
        content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
      };
    } finally {
      await client.end();
    }
  }
}

export { DbQueryTool };

