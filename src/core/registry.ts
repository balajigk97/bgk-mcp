import { minimatch } from "minimatch";
import { z } from "zod";

/** Tool configuration with metadata */
export interface ToolConfig {
  id: string;
  name: string;
  description: string;
  category: string;
  parameters: z.ZodType;
  version?: string;
  envVars?: string[];
  includeByDefault?: boolean;
  annotations?: Record<string, unknown>;
}

/** Interface all tools must implement */
export interface ToolHandler {
  execute(args: any): Promise<any>;
  isEnabled?(config: ToolConfig): boolean;
}

/** Tool constructor type */
export type ToolConstructor = new () => ToolHandler;

/** Tool middleware context */
export interface ToolContext {
  toolId: string;
  toolConfig: ToolConfig;
  args: unknown;
  result?: unknown;
}

/** Middleware function type */
export type ToolMiddleware = (
  context: ToolContext,
  next: (context: ToolContext) => Promise<unknown>
) => Promise<unknown>;

/** Global registry of all tools */
export const toolRegistry: Map<string, { config: ToolConfig; handlerClass: ToolConstructor }> = new Map();

/**
 * @Tool class decorator - registers a tool in the global registry
 */
export function Tool(config: ToolConfig) {
  return function <T extends ToolConstructor>(constructor: T) {
    if (toolRegistry.has(config.id)) {
      console.warn(`Tool with ID ${config.id} already registered. It will be overwritten.`);
    }
    toolRegistry.set(config.id, { config, handlerClass: constructor });
    return constructor;
  };
}

/**
 * Tool Registry Manager - handles filtering, middleware, and registration
 */
export class ToolRegistryManager {
  private initialized = false;
  private config: { tools?: { include?: string[]; exclude?: string[]; includeCategories?: string[]; excludeCategories?: string[] } } = {};
  private middlewares: ToolMiddleware[] = [];

  /**
   * Initialize the registry with config-based filtering
   */
  public async initialize(silent = true): Promise<void> {
    if (this.initialized) return;

    try {
      const { loadConfig } = await import("../config.js");
      this.config = loadConfig();
      this.initialized = true;

      if (!silent) {
        console.error(`[bgk-mcp] Registry initialized with ${toolRegistry.size} tools`);
      }
    } catch (error) {
      console.error("Error initializing tool registry:", error);
      throw error;
    }
  }

  private matchesPattern(toolId: string, patterns: string[]): boolean {
    return patterns.some((pattern) => toolId === pattern || minimatch(toolId, pattern));
  }

  /**
   * Determine if a tool should be included based on config
   */
  public shouldIncludeTool(toolConfig: ToolConfig): boolean {
    if (!this.config?.tools) {
      return toolConfig.includeByDefault !== false;
    }

    const { include, exclude, includeCategories, excludeCategories } = this.config.tools;

    if (exclude && exclude.length > 0 && this.matchesPattern(toolConfig.id, exclude)) {
      return false;
    }
    if (excludeCategories && excludeCategories.length > 0 && excludeCategories.includes(toolConfig.category)) {
      return false;
    }

    const isExplicitlyIncluded =
      (include && include.length > 0 && this.matchesPattern(toolConfig.id, include)) ||
      (includeCategories && includeCategories.length > 0 && includeCategories.includes(toolConfig.category));

    if (isExplicitlyIncluded) return true;
    return toolConfig.includeByDefault !== false;
  }

  /**
   * Register a middleware
   */
  public use(middleware: ToolMiddleware): void {
    this.middlewares.push(middleware);
  }

  /**
   * Create middleware chain for a tool execution
   */
  public createMiddlewareChain(
    toolId: string,
    toolConfig: ToolConfig,
    executeFunction: (args: unknown) => Promise<unknown>
  ): (args: unknown) => Promise<unknown> {
    if (this.middlewares.length === 0) return executeFunction;

    return async (args: unknown) => {
      const context: ToolContext = { toolId, toolConfig, args };
      let index = 0;

      const next = async (ctx: ToolContext): Promise<unknown> => {
        if (index < this.middlewares.length) {
          const middleware = this.middlewares[index++];
          return middleware(ctx, next);
        }
        const result = await executeFunction(ctx.args);
        ctx.result = result;
        return result;
      };

      return next(context);
    };
  }

  /**
   * Get all tools (optionally filtered by config)
   */
  public getAllTools(filtered = false): ToolConfig[] {
    const tools = Array.from(toolRegistry.values()).map((r) => r.config);
    if (filtered) return tools.filter((t) => this.shouldIncludeTool(t));
    return tools;
  }

  /**
   * Get tools by category
   */
  public getToolsByCategory(category: string, filtered = false): ToolConfig[] {
    return this.getAllTools(filtered).filter((c) => c.category === category);
  }

  /**
   * Get all categories
   */
  public getCategories(filtered = false): string[] {
    const categories = new Set<string>();
    this.getAllTools(filtered).forEach((c) => categories.add(c.category));
    return Array.from(categories);
  }

  /**
   * Get a specific tool by ID
   */
  public getToolById(id: string): ToolConfig | undefined {
    return toolRegistry.get(id)?.config;
  }

  /**
   * Get tool count
   */
  public getToolCount(): number {
    return toolRegistry.size;
  }

  /**
   * Get filtered tool count
   */
  public getFilteredToolCount(): number {
    return this.getAllTools(true).length;
  }
}

/** Singleton registry manager */
export const registry = new ToolRegistryManager();
