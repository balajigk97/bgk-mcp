import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import type { ServerConfig } from "../types/index.js";
import { zodToJsonSchema } from "../utils/zod-to-json.js";
import { getRegisteredTools } from "./registry.js";

/**
 * Core MCP Server - handles tool registration and request routing
 */
export class MCPServer {
  private server: Server;
  private config: ServerConfig;

  constructor(config: ServerConfig) {
    this.config = config;
    this.server = new Server(
      { name: config.name, version: config.version },
      { capabilities: { tools: {} } }
    );

    this.setupHandlers();
  }

  private setupHandlers(): void {
    // List all available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      const tools = getRegisteredTools();
      return {
        tools: Array.from(tools.entries()).map(([id, { metadata }]) => ({
          name: id,
          description: metadata.description,
          inputSchema: zodToJsonSchema(metadata.schema),
        })),
      };
    });

    // Execute a tool
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      const tool = getRegisteredTools().get(name);

      if (!tool) {
        return {
          content: [{ type: "text" as const, text: `Unknown tool: ${name}` }],
          isError: true,
        } as unknown as Record<string, unknown>;
      }

      // Validate input against schema
      const parsed = tool.metadata.schema.safeParse(args);
      if (!parsed.success) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Invalid parameters: ${parsed.error.message}`,
            },
          ],
          isError: true,
        } as unknown as Record<string, unknown>;
      }

      const result = await tool.handler.execute(parsed.data);
      return result as unknown as Record<string, unknown>;
    });
  }

  /**
   * Start the server with configured transport
   */
  async start(): Promise<void> {
    if (this.config.transport === "stdio") {
      const transport = new StdioServerTransport();
      await this.server.connect(transport);
      console.error(`[bgk-mcp] Server running on stdio`);
    } else {
      await this.startHttpTransport();
    }
  }

  private async startHttpTransport(): Promise<void> {
    const { createHttpTransport } = await import("../transports/http.js");
    const port = this.config.port || 3100;
    const host = this.config.host || "localhost";
    await createHttpTransport(this.server, { port, host });
    console.error(`[bgk-mcp] HTTP server running at http://${host}:${port}`);
  }
}
