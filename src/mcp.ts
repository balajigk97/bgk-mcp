#!/usr/bin/env bun
/**
 * BGK MCP Server - Personal MCP toolkit
 * Supports stdio and HTTP transports with full CLI
 */
import "dotenv/config";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { MCPServer } from "./core/index.js";
import "./loader.js";
import "./prompts-loader.js";

const VERSION = "0.2.0";

yargs(hideBin(process.argv))
  .scriptName("bgk-mcp")
  .version(VERSION)
  .usage("$0 [command] [options]")

  // Default command: start stdio server
  .command(
    "$0",
    "Start MCP server (stdio transport)",
    (y) => y,
    async () => {
      const server = new MCPServer({
        name: "bgk-mcp",
        version: VERSION,
        transport: "stdio",
      });
      await server.start();
    }
  )

  // Server command with explicit transport
  .command(
    "server",
    "Start MCP server with explicit transport",
    (y) =>
      y
        .option("transport", {
          alias: "t",
          type: "string",
          choices: ["stdio", "http"] as const,
          default: "stdio",
          description: "Transport type",
        })
        .option("port", {
          alias: "p",
          type: "number",
          default: 3100,
          description: "HTTP server port",
        })
        .option("host", {
          type: "string",
          default: "localhost",
          description: "HTTP server host",
        }),
    async (argv) => {
      const server = new MCPServer({
        name: "bgk-mcp",
        version: VERSION,
        transport: argv.transport as "stdio" | "http",
        port: argv.port,
        host: argv.host,
      });
      await server.start();
    }
  )

  // Web interface
  .command(
    "web",
    "Start web interface for tool management",
    (y) =>
      y.option("port", {
        alias: "p",
        type: "number",
        default: 5678,
        description: "Web server port",
      }),
    async (argv) => {
      const server = new MCPServer({
        name: "bgk-mcp",
        version: VERSION,
        transport: "http",
        port: argv.port,
      });
      await server.start();
    }
  )

  // List tools
  .command(
    "list-tools",
    "List all available tools",
    (y) =>
      y
        .option("json", { type: "boolean", description: "Output as JSON" })
        .option("category", {
          alias: "c",
          type: "string",
          description: "Filter by category",
        }),
    async (argv) => {
      const { listTools } = await import("./commands/index.js");
      await listTools({ json: argv.json, category: argv.category });
    }
  )

  // Info
  .command("info", "Show server info and configuration", {}, async () => {
    const { registry } = await import("./core/registry.js");
    const { BGK_MCP_DIR } = await import("./config.js");
    await registry.initialize();
    console.log(`\n  bgk-mcp v${VERSION}`);
    console.log(`  Tools: ${registry.getToolCount()} registered, ${registry.getFilteredToolCount()} active`);
    console.log(`  Categories: ${registry.getCategories().join(", ")}`);
    console.log(`  Config dir: ${BGK_MCP_DIR}\n`);
  })

  // Generate config
  .command(
    "generate-config",
    "Generate a default .bgkmcp.yaml config",
    (y) =>
      y.option("output", {
        alias: "o",
        type: "string",
        description: "Output file path",
      }),
    async (argv) => {
      const { generateConfig } = await import("./commands/index.js");
      await generateConfig(argv.output);
    }
  )

  // Doctor
  .command(
    "doctor",
    "Validate MCP configuration",
    (y) =>
      y.option("config", {
        type: "string",
        description: "Path to config file",
      }),
    async (argv) => {
      const { doctor } = await import("./commands/index.js");
      await doctor(argv.config);
    }
  )

  // View logs
  .command(
    "view-logs",
    "View MCP server logs",
    (y) =>
      y
        .option("tail", {
          alias: "f",
          type: "boolean",
          description: "Follow log output",
        })
        .option("lines", {
          alias: "n",
          type: "number",
          description: "Number of lines to show",
        }),
    async (argv) => {
      const { viewLogs } = await import("./commands/index.js");
      await viewLogs({ tail: argv.tail, lines: argv.lines });
    }
  )

  .strict()
  .help()
  .alias("h", "help")
  .parse();
