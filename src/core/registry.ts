import { z } from "zod";
import type { ToolHandler, ToolMetadata } from "../types/index.js";

/** Global registry of all tools */
const toolRegistry: Map<string, { metadata: ToolMetadata; handler: ToolHandler }> = new Map();

/**
 * Decorator options for @Tool
 */
interface ToolOptions {
  id: string;
  name: string;
  description: string;
  category: string;
  schema: z.ZodType<unknown>;
}

/**
 * @Tool decorator - registers a tool class in the global registry
 */
export function Tool(options: ToolOptions) {
  return function <T extends new (...args: unknown[]) => ToolHandler>(constructor: T) {
    const instance = new constructor();
    const metadata: ToolMetadata = {
      id: options.id,
      name: options.name,
      description: options.description,
      category: options.category,
      schema: options.schema,
    };
    toolRegistry.set(options.id, { metadata, handler: instance });
    return constructor;
  };
}

/**
 * Get all registered tools
 */
export function getRegisteredTools(): Map<string, { metadata: ToolMetadata; handler: ToolHandler }> {
  return toolRegistry;
}

/**
 * Get a specific tool by ID
 */
export function getTool(id: string): { metadata: ToolMetadata; handler: ToolHandler } | undefined {
  return toolRegistry.get(id);
}

/**
 * Get tools filtered by category
 */
export function getToolsByCategory(category: string): Array<{ metadata: ToolMetadata; handler: ToolHandler }> {
  return Array.from(toolRegistry.values()).filter(
    (entry) => entry.metadata.category === category
  );
}

/**
 * List all tool categories
 */
export function getCategories(): string[] {
  const categories = new Set<string>();
  for (const entry of toolRegistry.values()) {
    categories.add(entry.metadata.category);
  }
  return Array.from(categories);
}
