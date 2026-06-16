import chalk from "chalk";
import type { ToolConfig } from "../core/registry.js";
import { registry } from "../core/registry.js";

/**
 * List all registered tools
 */
export async function listTools(options: { json?: boolean; category?: string } = {}): Promise<void> {
  await registry.initialize();

  const allTools = registry.getAllTools(true);
  const tools = options.category
    ? allTools.filter((t) => t.category === options.category)
    : allTools;

  if (options.json) {
    const output = {
      tools: tools.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        category: t.category,
      })),
      totalCount: tools.length,
    };
    console.log(JSON.stringify(output, null, 2));
    return;
  }

  console.log(chalk.bold.cyan("\n  BGK MCP Tools\n"));
  console.log(chalk.gray(`  Total: ${tools.length} tools available\n`));

  // Group by category
  const categories = new Map<string, ToolConfig[]>();
  for (const tool of tools) {
    const list = categories.get(tool.category) || [];
    list.push(tool);
    categories.set(tool.category, list);
  }

  for (const [category, categoryTools] of categories) {
    console.log(chalk.yellow(`  ${category} (${categoryTools.length})`));
    for (const tool of categoryTools) {
      const desc = tool.description.length > 80
        ? tool.description.substring(0, 77) + "..."
        : tool.description;
      console.log(`    ${chalk.green(tool.name)} - ${chalk.gray(desc)}`);
    }
    console.log();
  }
}
