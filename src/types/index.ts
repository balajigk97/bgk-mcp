import { z } from "zod";

/** Metadata for a registered tool */
export interface ToolMetadata {
  id: string;
  name: string;
  description: string;
  category: string;
  schema: z.ZodType<unknown>;
}

/** Result returned by tool execution */
export interface ToolResult {
  content: Array<{
    type: "text" | "image" | "resource";
    text?: string;
    data?: string;
    mimeType?: string;
  }>;
  isError?: boolean;
}

/** Interface all tools must implement */
export interface ToolHandler {
  execute(params: unknown): Promise<ToolResult>;
}

/** Configuration for the server */
export interface ServerConfig {
  name: string;
  version: string;
  transport: "stdio" | "http";
  port?: number;
  host?: string;
}

/** Agent definition for multi-agent system */
export interface AgentConfig {
  id: string;
  name: string;
  description: string;
  model?: string;
  systemPrompt?: string;
  tools?: string[];
}

/** Transport type union */
export type TransportType = "stdio" | "http";
