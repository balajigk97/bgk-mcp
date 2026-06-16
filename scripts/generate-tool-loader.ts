#!/usr/bin/env bun
/**
 * Generates the tool loader file by scanning src/tools for index.ts files
 */
import { readdir, stat, writeFile } from "fs/promises";
import { join } from "path";

const TOOLS_DIR = join(import.meta.dir, "../src/tools");
const LOADER_PATH = join(import.meta.dir, "../src/loader.ts");

async function main() {
  const entries = await readdir(TOOLS_DIR);
  const toolDirs: string[] = [];

  for (const entry of entries) {
    const fullPath = join(TOOLS_DIR, entry);
    const stats = await stat(fullPath);
    if (stats.isDirectory()) {
      try {
        await stat(join(fullPath, "index.ts"));
        toolDirs.push(entry);
      } catch {
        // No index.ts, skip
      }
    }
  }

  const imports = toolDirs
    .sort()
    .map((dir) => `import "./tools/${dir}/index.js";`)
    .join("\n");

  const content = `/**
 * Auto-generated tool loader - imports all tool modules to trigger registration
 * Regenerate with: bun run generate:tools
 */
${imports}
`;

  await writeFile(LOADER_PATH, content, "utf-8");
  console.log(`Generated loader with ${toolDirs.length} tool modules: ${toolDirs.join(", ")}`);
}

main().catch(console.error);
