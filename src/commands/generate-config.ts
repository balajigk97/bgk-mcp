import fs from "fs";
import path from "path";
import { BGK_MCP_DIR } from "../config.js";
import { registry } from "../core/registry.js";

/**
 * Generate a default .bgkmcp.yaml config file
 */
export async function generateConfig(outputPath?: string): Promise<void> {
  await registry.initialize(true);

  const tools = registry.getAllTools();
  const categories = registry.getCategories();

  const yamlConfig = `# BGK MCP Configuration
# Controls which tools are available to your coding assistant.

# TOOL FILTERING OPTIONS
tools: {}
  # Only include these specific tools
  # include:
${tools.slice(0, 5).map((t) => `  #   - "${t.id}"  # ${t.description.substring(0, 60)}`).join("\n")}

  # Exclude specific tools
  # exclude:
${tools.slice(0, 3).map((t) => `  #   - "${t.id}"`).join("\n")}

  # Only include tools in these categories
  # includeCategories:
${categories.map((c) => `  #   - "${c}"`).join("\n")}

  # Exclude entire categories
  # excludeCategories:
${categories.slice(0, 2).map((c) => `  #   - "${c}"`).join("\n")}

# AVAILABLE CATEGORIES:
${categories.map((c) => `# - "${c}"`).join("\n")}

# AVAILABLE TOOLS:
${tools.map((t) => `# - ${t.id} (${t.name}): ${t.description.substring(0, 60)}`).join("\n")}

# LOGGING
# logging:
#   enabled: true
#   level: info  # debug | info | warn | error
#   maxSize: 10485760  # 10MB
#   maxFiles: 5
`;

  let targetPath: string;
  if (outputPath) {
    targetPath = path.resolve(outputPath);
  } else {
    if (!fs.existsSync(BGK_MCP_DIR)) {
      fs.mkdirSync(BGK_MCP_DIR, { recursive: true });
    }
    targetPath = path.join(BGK_MCP_DIR, "config.yaml");
  }

  fs.writeFileSync(targetPath, yamlConfig, "utf-8");
  console.log(`\nConfig file generated: ${targetPath}\n`);
}
