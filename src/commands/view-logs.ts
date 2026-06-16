import chalk from "chalk";
import { spawn } from "child_process";
import fs from "fs";
import { LOG_FILE } from "../services/logger.js";

export interface ViewLogsOptions {
  tail?: boolean;
  lines?: number;
}

/**
 * View MCP Tool logs with optional tailing
 */
export async function viewLogs(options: ViewLogsOptions = {}): Promise<void> {
  const shouldTail = options.tail || false;
  const lines = options.lines || 0;

  if (!fs.existsSync(LOG_FILE)) {
    console.error(chalk.red(`Log file not found: ${LOG_FILE}`));
    console.error(chalk.gray("No logs have been generated yet."));
    return;
  }

  if (!shouldTail) {
    console.log(chalk.cyan(`\nViewing logs from: ${LOG_FILE}\n`));
  }

  let cmd: string;
  let args: string[];

  if (shouldTail) {
    cmd = process.platform === "win32" ? "powershell" : "tail";
    args =
      process.platform === "win32"
        ? ["-Command", `Get-Content -Path "${LOG_FILE}" -Wait`]
        : ["-f", LOG_FILE];
  } else if (lines > 0) {
    cmd = process.platform === "win32" ? "powershell" : "tail";
    args =
      process.platform === "win32"
        ? ["-Command", `Get-Content -Path "${LOG_FILE}" -Tail ${lines}`]
        : ["-n", lines.toString(), LOG_FILE];
  } else {
    cmd = process.platform === "win32" ? "powershell" : "cat";
    args =
      process.platform === "win32"
        ? ["-Command", `Get-Content -Path "${LOG_FILE}"`]
        : [LOG_FILE];
  }

  const logReader = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
  logReader.stdout.pipe(process.stdout);
  logReader.stderr.on("data", (data) => {
    console.error(chalk.red(`Log reader error: ${data}`));
  });

  if (shouldTail) {
    process.on("SIGINT", () => {
      logReader.kill();
      process.exit(0);
    });
  }

  return new Promise((resolve) => {
    logReader.on("close", () => resolve());
  });
}
