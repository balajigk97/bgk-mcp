#!/usr/bin/env bun
/**
 * Interactive script to scaffold a new tool
 */
import { mkdir, writeFile } from "fs/promises";
import { join } from "path";

const args = process.argv.slice(2);

function prompt(question: string): string {
  process.stdout.write(question);
  const buf = Buffer.alloc(1024);
  const bytesRead = (globalThis as unknown as { Bun: { stdin: { read: (buf: Buffer) => number } } }).Bun?.stdin?.read(buf) || 0;
  return buf.toString("utf-8", 0, bytesRead).trim();
}

const toolId = args[0] || prompt("Tool ID (kebab-case, e.g., my-tool): ");
const toolName = args[1] || prompt("Tool name (camelCase, e.g., myTool): ");
const description = args[2] || prompt("Description: ");
const category = args[3] || prompt("Category (e.g., utility, web, database): ");

if (!toolId || !toolName) {
  console.error("Tool ID and name are required");
  process.exit(1);
}

const className = toolName.charAt(0).toUpperCase() + toolName.slice(1) + "Tool";
const toolDir = join(import.meta.dir, "../src/tools", toolId);

const toolContent = `import { z } from "zod";
import { Tool, CatchErrors } from "../../core/index.js";
import type { ToolHandler, ToolResult } from "../../types/index.js";

const schema = z.object({
  // Define your parameters here
  input: z.string().describe("Input parameter"),
});

type ${className}Params = z.infer<typeof schema>;

/**
 * ${description || `${toolName} tool`}
 */
@Tool({
  id: "${toolId}",
  name: "${toolName}",
  description: "${description || `TODO: Add description`}",
  category: "${category || "utility"}",
  schema,
})
class ${className} implements ToolHandler {
  @CatchErrors()
  async execute(params: unknown): Promise<ToolResult> {
    const { input } = params as ${className}Params;

    // TODO: Implement tool logic

    return {
      content: [{ type: "text", text: \`Result: \${input}\` }],
    };
  }
}

export { ${className} };
`;

const testContent = `import { describe, it, expect } from "bun:test";
import { ${className} } from "./index.js";

describe("${toolName}", () => {
  const tool = new ${className}();

  it("should execute successfully", async () => {
    const result = await tool.execute({ input: "test" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0].type).toBe("text");
  });
});
`;

await mkdir(toolDir, { recursive: true });
await writeFile(join(toolDir, "index.ts"), toolContent, "utf-8");
await writeFile(join(toolDir, `${toolId}.test.ts`), testContent, "utf-8");

console.log(`\n✅ Tool scaffolded at src/tools/${toolId}/`);
console.log(`   - index.ts (implementation)`);
console.log(`   - ${toolId}.test.ts (tests)`);
console.log(`\nRun 'bun run generate:tools' to update the loader.`);
