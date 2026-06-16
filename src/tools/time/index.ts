import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const getCurrentTimeSchema = z.object({
  timezone: z.string().describe('IANA timezone name (e.g., "America/New_York"). Defaults to system timezone.'),
});

const convertTimeSchema = z.object({
  sourceTimezone: z.string().describe('Source IANA timezone (e.g., "America/New_York")'),
  targetTimezone: z.string().describe('Target IANA timezone (e.g., "Europe/London")'),
  time: z.string().describe("Time to convert in 24-hour format (HH:MM)"),
});

type GetTimeParams = z.infer<typeof getCurrentTimeSchema>;
type ConvertTimeParams = z.infer<typeof convertTimeSchema>;

/**
 * Get current time in a specific timezone
 */
@Tool({
  id: "get-current-time",
  name: "getCurrentTime",
  description: "Get current time in a specific timezone",
  category: "utility",
  parameters: getCurrentTimeSchema,
  version: "1.0.0",
  includeByDefault: true,
})
class GetCurrentTimeTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetTimeParams): Promise<string> {
    const { timezone } = args;

    // Use Intl API for timezone support (no external deps needed in Bun)
    try {
      const now = new Date();
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
        timeZoneName: "longOffset",
      });

      const parts = formatter.formatToParts(now);
      const get = (type: string) => parts.find((p) => p.type === type)?.value || "";

      return JSON.stringify({
        timezone,
        datetime: `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}`,
        offset: get("timeZoneName"),
        iso: now.toISOString(),
      });
    } catch {
      throw new Error(`Invalid timezone: ${timezone}`);
    }
  }
}

/**
 * Convert time between timezones
 */
@Tool({
  id: "convert-time",
  name: "convertTime",
  description: "Convert a time from one timezone to another",
  category: "utility",
  parameters: convertTimeSchema,
  version: "1.0.0",
  includeByDefault: true,
})
class ConvertTimeTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ConvertTimeParams): Promise<string> {
    const { sourceTimezone, targetTimezone, time } = args;

    const [hours, minutes] = time.split(":").map(Number);
    if (isNaN(hours) || isNaN(minutes)) {
      throw new Error("Invalid time format. Use HH:MM (24-hour)");
    }

    // Create a date in the source timezone and convert to target
    const now = new Date();
    now.setHours(hours, minutes, 0, 0);

    const sourceFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: sourceTimezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZoneName: "short",
    });

    const targetFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: targetTimezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZoneName: "short",
    });

    return JSON.stringify({
      source: { timezone: sourceTimezone, time: sourceFormatter.format(now) },
      target: { timezone: targetTimezone, time: targetFormatter.format(now) },
    });
  }
}

export { ConvertTimeTool, GetCurrentTimeTool };

