import { exec } from "child_process";
import { promisify } from "util";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler, ToolResult } from "../../types/index.js";

const execAsync = promisify(exec);

const shellSchema = z.object({
  command: z.string().describe("Shell command to execute"),
  cwd: z.string().optional().describe("Working directory for the command"),
  timeout: z.number().optional().describe("Timeout in milliseconds (default: 30000)"),
});

const gitSchema = z.object({
  operation: z.enum(["status", "log", "diff", "branch", "stash-list"]).describe("Git operation to perform"),
  args: z.string().optional().describe("Additional arguments for the git command"),
  cwd: z.string().optional().describe("Repository path"),
});

type ShellParams = z.infer<typeof shellSchema>;
type GitParams = z.infer<typeof gitSchema>;

/**
 * Execute shell commands
 */
@Tool({
  id: "shell-exec",
  name: "shellExec",
  description: "Execute a shell command and return stdout/stderr. Use for running scripts, builds, etc.",
  category: "code-helpers",
  schema: shellSchema,
})
class ShellExecTool implements ToolHandler {
  private static readonly BLOCKED_PATTERNS = [
    /rm\s+-rf\s+\//i,
    /format\s+[a-z]:/i,
    /mkfs/i,
    /dd\s+if=/i,
  ];

  @CatchErrors()
  async execute(params: unknown): Promise<ToolResult> {
    const { command, cwd, timeout = 30000 } = params as ShellParams;

    // Safety check for dangerous commands
    for (const pattern of ShellExecTool.BLOCKED_PATTERNS) {
      if (pattern.test(command)) {
        return {
          content: [{ type: "text", text: `Blocked: This command matches a dangerous pattern.` }],
          isError: true,
        };
      }
    }

    const { stdout, stderr } = await execAsync(command, {
      cwd,
      timeout,
      maxBuffer: 10 * 1024 * 1024, // 10MB
    });

    return {
      content: [
        {
          type: "text",
          text: [
            stdout ? `STDOUT:\n${stdout}` : "",
            stderr ? `STDERR:\n${stderr}` : "",
          ]
            .filter(Boolean)
            .join("\n\n") || "(no output)",
        },
      ],
    };
  }
}

/**
 * Git operations helper
 */
@Tool({
  id: "git-helper",
  name: "gitHelper",
  description: "Perform common git operations: status, log, diff, branch list, stash list",
  category: "code-helpers",
  schema: gitSchema,
})
class GitHelperTool implements ToolHandler {
  @CatchErrors()
  async execute(params: unknown): Promise<ToolResult> {
    const { operation, args = "", cwd } = params as GitParams;

    const commands: Record<string, string> = {
      status: "git status --porcelain",
      log: "git log --oneline -20",
      diff: "git diff",
      branch: "git branch -a",
      "stash-list": "git stash list",
    };

    const baseCmd = commands[operation];
    const fullCmd = args ? `${baseCmd} ${args}` : baseCmd;

    const { stdout, stderr } = await execAsync(fullCmd, { cwd, timeout: 15000 });

    return {
      content: [
        {
          type: "text",
          text: stdout || stderr || "(no output)",
        },
      ],
    };
  }
}

export { GitHelperTool, ShellExecTool };

