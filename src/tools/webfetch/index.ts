import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const schema = z.object({
  url: z.string().url().describe("The URL to fetch"),
  timeout: z.number().int().default(30).describe("Timeout in seconds"),
  maxLength: z.number().int().min(1).max(150000).default(100000).describe("Maximum response length"),
  startIndex: z.number().int().min(0).default(0).describe("Start at this character index (for pagination)"),
  raw: z.boolean().default(false).optional().describe("Return raw HTML instead of cleaned text"),
});

type WebFetchParams = z.infer<typeof schema>;

/**
 * Fetch web content and extract readable text
 */
@Tool({
  id: "webfetch",
  name: "webFetch",
  description:
    "Fetch a URL from the internet and extract its content as readable text. " +
    "Strips scripts, styles, and HTML tags. Supports pagination via startIndex.",
  category: "web",
  parameters: schema,
  version: "2.0.0",
  includeByDefault: true,
})
class WebFetchTool implements ToolHandler {
  @CatchErrors()
  async execute(args: WebFetchParams): Promise<string> {
    const { url, timeout = 30, maxLength = 100000, startIndex = 0, raw = false } = args;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout * 1000);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": "bgk-mcp/1.0 (Web Fetch Tool)",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      let html = await response.text();

      if (raw) {
        return html.substring(startIndex, startIndex + maxLength);
      }

      // Strip scripts and styles
      html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
      html = html.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");

      // Strip HTML tags, decode entities, normalize whitespace
      let text = html
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, " ")
        .trim();

      return text.substring(startIndex, startIndex + maxLength);
    } finally {
      clearTimeout(timer);
    }
  }
}

export { WebFetchTool };

