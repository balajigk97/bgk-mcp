#!/usr/bin/env bun
/**
 * BGK MCP Server - Personal MCP toolkit
 * Supports stdio and HTTP transports
 */
import "dotenv/config";
import { MCPServer } from "./core/index.js";
import "./loader.js";
import type { TransportType } from "./types/index.js";

const args = process.argv.slice(2);
const transportFlag = args.find((a) => a === "--transport" || a === "-t");
const transportIndex = transportFlag ? args.indexOf(transportFlag) + 1 : -1;
const transport: TransportType = (args[transportIndex] as TransportType) || "stdio";

const server = new MCPServer({
  name: "bgk-mcp",
  version: "0.1.0",
  transport,
  port: parseInt(process.env.PORT || "3100"),
  host: process.env.HOST || "localhost",
});

server.start().catch((err) => {
  console.error("Fatal error starting server:", err);
  process.exit(1);
});
