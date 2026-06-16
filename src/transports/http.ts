import type { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import express from "express";

interface HttpTransportOptions {
  port: number;
  host: string;
}

/**
 * Create an HTTP/SSE transport for the MCP server
 */
export async function createHttpTransport(
  server: Server,
  options: HttpTransportOptions
): Promise<void> {
  const app = express();
  app.use(express.json());

  // Health check
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", server: "bgk-mcp" });
  });

  // SSE endpoint for MCP
  let transport: SSEServerTransport | null = null;

  app.get("/sse", async (req, res) => {
    transport = new SSEServerTransport("/messages", res);
    await server.connect(transport);
  });

  app.post("/messages", async (req, res) => {
    if (!transport) {
      res.status(400).json({ error: "No active SSE connection" });
      return;
    }
    await transport.handlePostMessage(req, res);
  });

  return new Promise((resolve) => {
    app.listen(options.port, options.host, () => {
      resolve();
    });
  });
}
