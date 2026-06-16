import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const NWS_API_BASE = "https://api.weather.gov";

const schema = z.object({
  latitude: z.number().describe("Latitude for forecast").min(-90).max(90),
  longitude: z.number().describe("Longitude for forecast").min(-180).max(180),
});

type WeatherParams = z.infer<typeof schema>;

/**
 * Weather forecast using the National Weather Service API
 */
@Tool({
  id: "weather",
  name: "getWeatherForecast",
  description: "Get the weather forecast for a given latitude and longitude (US only, NWS API)",
  category: "utility",
  parameters: schema,
  version: "1.0.0",
  includeByDefault: true,
})
class WeatherTool implements ToolHandler {
  @CatchErrors()
  async execute(args: WeatherParams): Promise<string> {
    const { latitude, longitude } = args;

    const pointsUrl = `${NWS_API_BASE}/points/${latitude},${longitude}`;
    const pointsResp = await fetch(pointsUrl, {
      headers: { "User-Agent": "bgk-mcp/1.0", Accept: "application/geo+json" },
    });

    if (!pointsResp.ok) {
      throw new Error(`NWS API error: ${pointsResp.status}`);
    }

    const pointsData = (await pointsResp.json()) as any;
    const forecastUrl = pointsData?.properties?.forecast;
    if (!forecastUrl) throw new Error("Failed to get forecast URL from NWS API");

    const forecastResp = await fetch(forecastUrl, {
      headers: { "User-Agent": "bgk-mcp/1.0", Accept: "application/geo+json" },
    });

    if (!forecastResp.ok) {
      throw new Error(`NWS forecast error: ${forecastResp.status}`);
    }

    const forecastData = (await forecastResp.json()) as any;
    const periods = forecastData?.properties?.periods?.slice(0, 5) || [];

    return JSON.stringify(periods, null, 2);
  }
}

export { WeatherTool };

