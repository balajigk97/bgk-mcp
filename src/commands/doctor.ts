import chalk from "chalk";
import fs from "fs";
import yaml from "js-yaml";
import path from "path";

/**
 * Validate MCP configuration files
 */
export async function doctor(configPath?: string): Promise<void> {
  console.log(chalk.bold.cyan("\n  BGK MCP Doctor\n"));

  const searchPaths = configPath
    ? [configPath]
    : [
        path.join(process.cwd(), ".bgkmcp.yaml"),
        path.join(process.cwd(), ".bgkmcp.yml"),
        path.join(process.env.HOME || process.env.USERPROFILE || "", ".bgkmcp", "config.yaml"),
      ];

  let foundConfig: string | null = null;
  let issues: string[] = [];
  let passed: string[] = [];

  // Check for config file
  for (const p of searchPaths) {
    if (fs.existsSync(p)) {
      foundConfig = p;
      break;
    }
  }

  if (foundConfig) {
    passed.push(`Config file found: ${foundConfig}`);

    // Validate YAML syntax
    try {
      const content = fs.readFileSync(foundConfig, "utf-8");
      const parsed = yaml.load(content) as Record<string, unknown>;

      if (parsed && typeof parsed === "object") {
        passed.push("YAML syntax is valid");

        // Check for known keys
        const knownKeys = ["tools", "logging", "knowledgeGraph", "prompts"];
        const unknownKeys = Object.keys(parsed).filter((k) => !knownKeys.includes(k));
        if (unknownKeys.length > 0) {
          issues.push(`Unknown config keys: ${unknownKeys.join(", ")}`);
        } else {
          passed.push("All config keys are valid");
        }

        // Validate tools section
        if (parsed.tools && typeof parsed.tools === "object") {
          const tools = parsed.tools as Record<string, unknown>;
          const validToolKeys = ["include", "exclude", "includeCategories", "excludeCategories"];
          const unknownToolKeys = Object.keys(tools).filter((k) => !validToolKeys.includes(k));
          if (unknownToolKeys.length > 0) {
            issues.push(`Unknown tools config keys: ${unknownToolKeys.join(", ")}`);
          }
        }
      } else {
        issues.push("Config file is empty or not a valid YAML object");
      }
    } catch (error) {
      issues.push(`YAML parse error: ${error instanceof Error ? error.message : String(error)}`);
    }
  } else {
    issues.push("No config file found (optional - defaults will be used)");
  }

  // Check environment
  const envFile = path.join(process.cwd(), ".env");
  if (fs.existsSync(envFile)) {
    passed.push(".env file found");
  } else {
    issues.push(".env file not found (optional)");
  }

  // Print results
  console.log(chalk.green("  Passed:"));
  for (const p of passed) {
    console.log(chalk.green(`    ✓ ${p}`));
  }

  if (issues.length > 0) {
    console.log(chalk.yellow("\n  Warnings:"));
    for (const i of issues) {
      console.log(chalk.yellow(`    ⚠ ${i}`));
    }
  }

  console.log(chalk.gray(`\n  ${passed.length} checks passed, ${issues.length} warnings\n`));
}
