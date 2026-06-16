import fs from "fs";
import os from "os";
import path from "path";

enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

/**
 * File-based logger with rotation support
 */
class McpLogger {
  private logDir: string;
  private logFile: string;
  private enabled: boolean;
  private logLevel: LogLevel;
  private maxSize: number;
  private maxFiles: number;
  private initialized: boolean;

  constructor() {
    this.logDir = path.join(os.homedir(), ".bgkmcp", "logs");
    this.logFile = path.join(this.logDir, "bgk-mcp.log");
    this.enabled = true;
    this.logLevel = LogLevel.INFO;
    this.maxSize = 10;
    this.maxFiles = 5;
    this.initialized = false;
    this.ensureLogDir();
  }

  private loadConfigIfNeeded(): void {
    if (this.initialized) return;

    try {
      const { loadConfig } = require("./config");
      const config = loadConfig();
      if (config.logging) {
        if (typeof config.logging.enabled === "boolean") this.enabled = config.logging.enabled;
        if (typeof config.logging.level === "string") {
          const levels: Record<string, LogLevel> = {
            debug: LogLevel.DEBUG,
            info: LogLevel.INFO,
            warn: LogLevel.WARN,
            error: LogLevel.ERROR,
          };
          this.logLevel = levels[config.logging.level.toLowerCase()] ?? LogLevel.INFO;
        }
        if (typeof config.logging.maxSize === "number") this.maxSize = config.logging.maxSize;
        if (typeof config.logging.maxFiles === "number") this.maxFiles = config.logging.maxFiles;
      }
    } catch {
      // Fallback to defaults
    } finally {
      this.initialized = true;
    }
  }

  private ensureLogDir(): void {
    try {
      if (!fs.existsSync(this.logDir)) {
        fs.mkdirSync(this.logDir, { recursive: true });
      }
    } catch {
      // Silent fail
    }
  }

  private checkRotation(): void {
    try {
      if (!fs.existsSync(this.logFile)) return;

      const stats = fs.statSync(this.logFile);
      const fileSizeInMB = stats.size / (1024 * 1024);

      if (fileSizeInMB > this.maxSize) {
        for (let i = this.maxFiles - 1; i > 0; i--) {
          const oldFile = `${this.logFile}.${i}`;
          const newFile = `${this.logFile}.${i + 1}`;
          if (fs.existsSync(oldFile) && i < this.maxFiles) {
            fs.renameSync(oldFile, newFile);
          }
        }
        if (fs.existsSync(this.logFile)) {
          fs.renameSync(this.logFile, `${this.logFile}.1`);
        }
      }
    } catch {
      // Silent fail
    }
  }

  private write(level: LogLevel, message: string, data?: unknown): void {
    this.loadConfigIfNeeded();

    if (!this.enabled || level < this.logLevel) return;

    try {
      this.checkRotation();

      const timestamp = new Date().toISOString();
      const levelName = LogLevel[level];
      const logData = data ? JSON.stringify(data) : "";
      const logMessage = `${timestamp} [${levelName}] ${message}${logData ? " " + logData : ""}\n`;

      if (level === LogLevel.ERROR) {
        console.error(`[${levelName}] ${message}${logData ? " " + logData : ""}`);
      }

      if (!fs.existsSync(this.logDir)) {
        fs.mkdirSync(this.logDir, { recursive: true });
      }

      fs.appendFileSync(this.logFile, logMessage);
    } catch {
      // Silent fail
    }
  }

  public debug(message: string, data?: unknown): void {
    this.write(LogLevel.DEBUG, message, data);
  }

  public info(message: string, data?: unknown): void {
    this.write(LogLevel.INFO, message, data);
  }

  public warn(message: string, data?: unknown): void {
    this.write(LogLevel.WARN, message, data);
  }

  public error(message: string, data?: unknown): void {
    this.write(LogLevel.ERROR, message, data);
  }

  public getLogFile(): string {
    return this.logFile;
  }

  public getLogDir(): string {
    return this.logDir;
  }
}

const logger = new McpLogger();

export const LOG_DIR = logger.getLogDir();
export const LOG_FILE = logger.getLogFile();

export function logDebug(message: string, data?: unknown): void {
  logger.debug(message, data);
}
export function logInfo(message: string, data?: unknown): void {
  logger.info(message, data);
}
export function logWarn(message: string, data?: unknown): void {
  logger.warn(message, data);
}
export function logError(message: string, data?: unknown): void {
  logger.error(message, data);
}

export default logger;
