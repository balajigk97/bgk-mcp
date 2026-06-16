import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const schema = z.object({
  address: z.string().optional().describe("Address or place name to geocode"),
  latitude: z.number().optional().describe("Latitude for reverse geocoding"),
  longitude: z.number().optional().describe("Longitude for reverse geocoding"),
});

type GeoParams = z.infer<typeof schema>;

/**
 * Geocode addresses or reverse-geocode coordinates
 */
@Tool({
  id: "location-to-coords",
  name: "locationToCoords",
  description: "Convert an address to coordinates or coordinates to an address (geocoding/reverse geocoding)",
  category: "utility",
  parameters: schema,
  version: "1.0.0",
  includeByDefault: true,
})
class LocationToCoordsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GeoParams): Promise<string> {
    if (args.address) {
      // Forward geocoding using Nominatim (free, no API key needed)
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(args.address)}&limit=3`;
      const resp = await fetch(url, {
        headers: { "User-Agent": "bgk-mcp/1.0" },
      });

      if (!resp.ok) throw new Error(`Geocoding error: ${resp.status}`);
      const results = (await resp.json()) as any[];

      return JSON.stringify(
        results.map((r) => ({
          displayName: r.display_name,
          latitude: parseFloat(r.lat),
          longitude: parseFloat(r.lon),
          type: r.type,
        })),
        null,
        2
      );
    }

    if (args.latitude !== undefined && args.longitude !== undefined) {
      // Reverse geocoding
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${args.latitude}&lon=${args.longitude}`;
      const resp = await fetch(url, {
        headers: { "User-Agent": "bgk-mcp/1.0" },
      });

      if (!resp.ok) throw new Error(`Reverse geocoding error: ${resp.status}`);
      const result = (await resp.json()) as any;

      return JSON.stringify({
        displayName: result.display_name,
        address: result.address,
        latitude: parseFloat(result.lat),
        longitude: parseFloat(result.lon),
      });
    }

    throw new Error("Provide either 'address' for geocoding or 'latitude'+'longitude' for reverse geocoding");
  }
}

export { LocationToCoordsTool };

