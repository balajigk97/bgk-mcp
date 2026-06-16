import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    GetPromptRequestSchema,
    ListPromptsRequestSchema,
    ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { logError, logInfo } from "../services/logger.js";
import { zodToJsonSchema } from "../utils/zod-to-json.js";
import { promptRegistry } from "./prompts.js";
import { registry, toolRegistry } from "./registry.js";

export type TransportType = "stdio" | "http";

export interface ServerConfig {
  name: string;
  version: string;
  transport: TransportType;
  port?: number;
  host?: string;
  endpoint?: string;
}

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
      { capabilities: { tools: {}, prompts: {} } }
    );

    this.setupHandlers();
  }

  private setupHandlers(): void {
    // --- Prompts ---
    this.server.setRequestHandler(ListPromptsRequestSchema, async () => {
      const prompts = Array.from(promptRegistry.values()).map(({ config }) => ({
        name: config.name,
        description: config.description,
        arguments: config.arguments.map((a) => ({
          name: a.name,
          description: a.description,
          required: a.required ?? false,
        })),
      }));
      return { prompts };
    });

    this.server.setRequestHandler(GetPromptRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      let found: { config: any; handlerClass: any } | undefined;
      for (const [, entry] of promptRegistry) {
        if (entry.config.name === name) {
          found = entry;
          break;
        }
      }
      if (!found) {
        return { messages: [{ role: "user", content: { type: "text", text: `Unknown prompt: ${name}` } }] };
      }
      const handler = new found.handlerClass();
      const content = await handler.load(args || {});
      return {
        messages: [{ role: "user", content: { type: "text", text: content } }],
      };
    });

    // --- Tools ---
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      const tools: Array<{ name: string; description: string; inputSchema: Record<string, unknown> }> = [];

      toolRegistry.forEach((registration) => {
        if (!registry.shouldIncludeTool(registration.config)) return;

        const handler = new registration.handlerClass();
        if (handler.isEnabled && !handler.isEnabled(registration.config)) return;

        tools.push({
          name: registration.config.name,
          description: registration.config.description,
          inputSchema: zodToJsonSchema(registration.config.parameters),
        });
      });

      return { tools };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      // Find tool by name
      let foundEntry: { config: any; handlerClass: any } | undefined;
      for (const [, entry] of toolRegistry) {
        if (entry.config.name === name) {
          foundEntry = entry;
          break;
        }
      }

      if (!foundEntry) {
        return {
          content: [{ type: "text" as const, text: `Unknown tool: ${name}` }],
          isError: true,
        } as unknown as Record<string, unknown>;
      }

      // Validate input
      const parsed = foundEntry.config.parameters.safeParse(args);
      if (!parsed.success) {
        return {
          content: [{ type: "text" as const, text: `Invalid parameters: ${parsed.error.message}` }],
          isError: true,
        } as unknown as Record<string, unknown>;
      }

      try {
        const handler = new foundEntry.handlerClass();
        const baseExecute = handler.execute.bind(handler);

        // Apply middleware chain
        const execute = registry.createMiddlewareChain(
          foundEntry.config.id,
          foundEntry.config,
          baseExecute
        );

        const result = await execute(parsed.data);

        // Handle string results (tool returns JSON string)
        const text = typeof result === "string" ? result : JSON.stringify(result, null, 2);
        logInfo(`Tool executed: ${name}`);

        return {
          content: [{ type: "text" as const, text }],
        } as unknown as Record<string, unknown>;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        logError(`Tool error: ${name}`, { error: message });
        return {
          content: [{ type: "text" as const, text: `Error: ${message}` }],
          isError: true,
        } as unknown as Record<string, unknown>;
      }
    });
  }

  /**
   * Start the server with configured transport
   */
  async start(): Promise<void> {
    await registry.initialize();

    if (this.config.transport === "stdio") {
      const transport = new StdioServerTransport();
      await this.server.connect(transport);
      logInfo("Server running on stdio");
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
    logInfo(`HTTP server running at http://${host}:${port}`);
  }
}
