import { mkdir, readdir, readFile, stat, writeFile } from "fs/promises";
import { join, resolve } from "path";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler, ToolResult } from "../../types/index.js";

const readSchema = z.object({
  path: z.string().describe("Path to the file to read"),
  encoding: z.enum(["utf-8", "base64"]).optional().describe("File encoding (default: utf-8)"),
});

const writeSchema = z.object({
  path: z.string().describe("Path to write the file"),
  content: z.string().describe("Content to write"),
  createDirs: z.boolean().optional().describe("Create parent directories if they don't exist"),
});

const listSchema = z.object({
  path: z.string().describe("Directory path to list"),
  recursive: z.boolean().optional().describe("List files recursively"),
});

type ReadParams = z.infer<typeof readSchema>;
type WriteParams = z.infer<typeof writeSchema>;
type ListParams = z.infer<typeof listSchema>;

/**
 * Read file contents
 */
@Tool({
  id: "file-read",
  name: "fileRead",
  description: "Read the contents of a file at the specified path",
  category: "file-ops",
  schema: readSchema,
})
class FileReadTool implements ToolHandler {
  @CatchErrors()
  async execute(params: unknown): Promise<ToolResult> {
    const { path: filePath, encoding = "utf-8" } = params as ReadParams;
    const resolved = resolve(filePath);
    const content = await readFile(resolved, { encoding });

    return {
      content: [{ type: "text", text: content }],
    };
  }
}

/**
 * Write content to a file
 */
@Tool({
  id: "file-write",
  name: "fileWrite",
  description: "Write content to a file. Optionally creates parent directories.",
  category: "file-ops",
  schema: writeSchema,
})
class FileWriteTool implements ToolHandler {
  @CatchErrors()
  async execute(params: unknown): Promise<ToolResult> {
    const { path: filePath, content, createDirs = false } = params as WriteParams;
    const resolved = resolve(filePath);

    if (createDirs) {
      const dir = resolved.substring(0, resolved.lastIndexOf("/") || resolved.lastIndexOf("\\"));
      await mkdir(dir, { recursive: true });
    }

    await writeFile(resolved, content, "utf-8");

    return {
      content: [{ type: "text", text: `File written successfully: ${resolved}` }],
    };
  }
}

/**
 * List directory contents
 */
@Tool({
  id: "file-list",
  name: "fileList",
  description: "List files and directories at the specified path",
  category: "file-ops",
  schema: listSchema,
})
class FileListTool implements ToolHandler {
  @CatchErrors()
  async execute(params: unknown): Promise<ToolResult> {
    const { path: dirPath, recursive = false } = params as ListParams;
    const resolved = resolve(dirPath);
    const entries = await this.listDir(resolved, recursive);

    return {
      content: [{ type: "text", text: JSON.stringify(entries, null, 2) }],
    };
  }

  private async listDir(dir: string, recursive: boolean): Promise<Array<{ name: string; type: string; size: number }>> {
    const items = await readdir(dir);
    const results: Array<{ name: string; type: string; size: number }> = [];

    for (const item of items) {
      const fullPath = join(dir, item);
      const stats = await stat(fullPath);

      results.push({
        name: item,
        type: stats.isDirectory() ? "directory" : "file",
        size: stats.size,
      });

      if (recursive && stats.isDirectory()) {
        const subItems = await this.listDir(fullPath, true);
        results.push(...subItems.map((i) => ({ ...i, name: `${item}/${i.name}` })));
      }
    }

    return results;
  }
}

export { FileListTool, FileReadTool, FileWriteTool };

