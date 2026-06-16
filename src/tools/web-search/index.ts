import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler, ToolResult } from "../../types/index.js";

const schema = z.object({
  query: z.string().describe("The search query"),
  maxResults: z.number().optional().describe("Maximum number of results to return (default: 5)"),
});

type WebSearchParams = z.infer<typeof schema>;

/**
 * Web search tool using configurable search providers
 */
@Tool({
  id: "web-search",
  name: "webSearch",
  description: "Search the web for information. Returns relevant results with titles, URLs, and snippets.",
  category: "web",
  schema,
})
class WebSearchTool implements ToolHandler {
  @CatchErrors()
  async execute(params: unknown): Promise<ToolResult> {
    const { query, maxResults = 5 } = params as WebSearchParams;
    const apiKey = process.env.SEARCH_API_KEY;

    if (!apiKey) {
      return {
        content: [
          {
            type: "text",
            text: "SEARCH_API_KEY environment variable not set. Configure it in .env to enable web search.",
          },
        ],
        isError: true,
      };
    }

    // Google Custom Search API
    const response = await axios.get("https://www.googleapis.com/customsearch/v1", {
      params: {
        key: apiKey,
        cx: process.env.SEARCH_ENGINE_ID,
        q: query,
        num: Math.min(maxResults, 10),
      },
    });

    const results = (response.data.items || []).map(
      (item: { title: string; link: string; snippet: string }) => ({
        title: item.title,
        url: item.link,
        snippet: item.snippet,
      })
    );

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(results, null, 2),
        },
      ],
    };
  }
}

export { WebSearchTool };

