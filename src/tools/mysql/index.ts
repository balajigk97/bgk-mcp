import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const querySchema = z.object({
  connectionString: z.string().optional().describe("MySQL connection string (or uses MYSQL_URL env)"),
  query: z.string().describe("SQL query to execute"),
  database: z.string().optional().describe("Database name"),
});

type QueryParams = z.infer<typeof querySchema>;

/**
 * Execute MySQL queries via dynamic import of mysql2
 */
@Tool({
  id: "mysql-query",
  name: "mysqlQuery",
  description: "Execute a SQL query against a MySQL database (requires mysql2 package installed)",
  category: "database",
  parameters: querySchema,
  envVars: ["MYSQL_URL"],
})
class MysqlQueryTool implements ToolHandler {
  @CatchErrors()
  async execute(args: QueryParams): Promise<string> {
    const connStr = args.connectionString || process.env.MYSQL_URL;
    if (!connStr) throw new Error("No MySQL connection string. Set MYSQL_URL or pass connectionString.");

    // Safety checks
    const upperQuery = args.query.trim().toUpperCase();
    if (upperQuery.startsWith("DROP") || upperQuery.startsWith("TRUNCATE")) {
      if (!args.query.includes("--allow-destructive")) {
        throw new Error("Destructive operation blocked. Add '--allow-destructive' to confirm.");
      }
    }

    let mysql: any;
    try {
      mysql = await import("mysql2/promise" as string);
    } catch {
      throw new Error("mysql2 package not installed. Run: bun add mysql2");
    }

    const connection = await mysql.createConnection(connStr);
    try {
      const [rows, fields] = await connection.execute(args.query);
      return JSON.stringify({
        rows: Array.isArray(rows) ? rows.slice(0, 100) : rows,
        fields: (fields as any)?.map((f: any) => ({ name: f.name, type: f.type })),
      }, null, 2);
    } finally {
      await connection.end();
    }
  }
}

export { MysqlQueryTool };

