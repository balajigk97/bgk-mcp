import fs from "fs";
import yaml from "js-yaml";
import os from "os";
import path from "path";
import { z } from "zod";

export const BGK_MCP_DIR = path.join(os.homedir(), ".bgkmcp");

const ENV_CONFIG_PREFIX = "BGK_MCP_CONFIG";
const ENV_DELIMITER = "__";

const bgkMcpConfigSchema = z.object({
  source: z.string().optional(),
  tools: z
    .object({
      include: z.union([z.string().transform((val) => [val]), z.array(z.string())]).optional(),
      exclude: z.union([z.string().transform((val) => [val]), z.array(z.string())]).optional(),
      includeCategories: z.union([z.string().transform((val) => [val]), z.array(z.string())]).optional(),
      excludeCategories: z.union([z.string().transform((val) => [val]), z.array(z.string())]).optional(),
    })
    .optional(),
  logging: z
    .object({
      enabled: z.boolean().default(true),
      level: z.enum(["debug", "info", "warn", "error"]).default("info"),
      maxSize: z.number().default(10),
      maxFiles: z.number().default(5),
    })
    .optional(),
  knowledgeGraph: z
    .object({
      filePath: z.string().optional(),
    })
    .optional(),
  prompts: z
    .object({
      repositories: z
        .array(
          z.object({
            type: z.enum(["remote", "local"]).default("remote"),
            path: z.string(),
            include: z.array(z.string()).optional(),
          })
        )
        .optional(),
    })
    .optional(),
});

export type BgkMcpConfig = z.infer<typeof bgkMcpConfigSchema>;

export const defaultConfig: BgkMcpConfig = {
  logging: { enabled: true, level: "info", maxSize: 10, maxFiles: 5 },
  knowledgeGraph: { filePath: path.join(BGK_MCP_DIR, "knowledge-graph.json") },
  prompts: { repositories: [] },
  tools: { include: [], exclude: [], includeCategories: [], excludeCategories: [] },
};

/**
 * Coerce string environment variable values to appropriate types
 */
function coerceValue(value: string): string | number | boolean {
  if (value === "true") return true;
  if (value === "false") return false;
  const num = Number(value);
  if (!isNaN(num) && value.trim() !== "") return num;
  return value;
}

/**
 * Set a nested property on an object using dot-notation path
 */
function setNestedProperty(obj: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split(".");
  let current: Record<string, unknown> = obj;

  for (let i = 0; i < keys.length - 1; i++) {
    if (!(keys[i] in current) || typeof current[keys[i]] !== "object") {
      current[keys[i]] = {};
    }
    current = current[keys[i]] as Record<string, unknown>;
  }

  current[keys[keys.length - 1]] = value;
}

const ARRAY_FIELD_PATHS = new Set([
  "tools.include",
  "tools.exclude",
  "tools.includeCategories",
  "tools.excludeCategories",
]);

/**
 * Load configuration from environment variables with BGK_MCP_CONFIG__ prefix
 */
export function loadConfigFromEnvironment(): Partial<BgkMcpConfig> {
  const envConfig: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(process.env)) {
    if (!key.startsWith(ENV_CONFIG_PREFIX + ENV_DELIMITER) || !value) continue;

    const configPath = key
      .slice((ENV_CONFIG_PREFIX + ENV_DELIMITER).length)
      .toLowerCase()
      .replace(new RegExp(ENV_DELIMITER, "g"), ".");

    if (ARRAY_FIELD_PATHS.has(configPath)) {
      setNestedProperty(envConfig, configPath, value.split(",").map((s) => s.trim()));
    } else {
      setNestedProperty(envConfig, configPath, coerceValue(value));
    }
  }

  return envConfig as Partial<BgkMcpConfig>;
}

/**
 * Deep merge two objects
 */
function deepMerge(target: Record<string, unknown>, source: Record<string, unknown>): Record<string, unknown> {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (
      source[key] &&
      typeof source[key] === "object" &&
      !Array.isArray(source[key]) &&
      target[key] &&
      typeof target[key] === "object"
    ) {
      result[key] = deepMerge(target[key] as Record<string, unknown>, source[key] as Record<string, unknown>);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

/**
 * Get config file path from CLI args
 */
function getConfigPathFromArgs(): string | undefined {
  const args = process.argv;
  const configIndex = args.indexOf("--config");
  if (configIndex !== -1 && args[configIndex + 1]) {
    return args[configIndex + 1];
  }
  return undefined;
}

/**
 * Load configuration from YAML file + environment overrides
 */
export function loadConfig(): BgkMcpConfig {
  const configFromArg = getConfigPathFromArgs();

  if (!fs.existsSync(BGK_MCP_DIR)) {
    fs.mkdirSync(BGK_MCP_DIR, { recursive: true });
  }

  const configPaths = [
    ...(configFromArg ? [configFromArg] : []),
    path.join(process.cwd(), ".bgkmcp.yaml"),
    path.join(process.cwd(), ".bgkmcp.yml"),
    path.join(BGK_MCP_DIR, "config.yaml"),
    path.join(BGK_MCP_DIR, "config.yml"),
  ];

  const environmentConfig = loadConfigFromEnvironment();

  for (const configPath of configPaths) {
    if (fs.existsSync(configPath)) {
      try {
        const fileContent = fs.readFileSync(configPath, "utf-8");
        const parsed = yaml.load(fileContent) as Record<string, unknown>;

        if (parsed && typeof parsed === "object") {
          const merged = deepMerge(deepMerge(defaultConfig as unknown as Record<string, unknown>, parsed), environmentConfig as Record<string, unknown>);
          const validated = bgkMcpConfigSchema.parse({ ...merged, source: configPath });
          return validated;
        }
      } catch (error) {
        console.error(`Error loading config from ${configPath}:`, error);
      }
    }
  }

  if (Object.keys(environmentConfig).length > 0) {
    return bgkMcpConfigSchema.parse(deepMerge(defaultConfig as unknown as Record<string, unknown>, environmentConfig as Record<string, unknown>));
  }

  return defaultConfig;
}

/**
 * Get path to knowledge graph file
 */
export function getKnowledgeGraphPath(): string {
  const config = loadConfig();
  return config.knowledgeGraph?.filePath || path.join(BGK_MCP_DIR, "knowledge-graph.json");
}
