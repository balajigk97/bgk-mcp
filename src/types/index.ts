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

/** Agent definition for multi-agent system */
export interface AgentConfig {
  id: string;
  name: string;
  description: string;
  model?: string;
  systemPrompt?: string;
  tools?: string[];
}

// Re-export core types for convenience
export type { ToolConfig, ToolConstructor, ToolContext, ToolHandler, ToolMiddleware } from "../core/registry.js";

