import { describe, expect, it } from "bun:test";

describe("bgk-mcp server", () => {
  it("should export MCPServer", async () => {
    const { MCPServer } = await import("../src/core/server.js");
    expect(MCPServer).toBeDefined();
  });

  it("should have tool registry", async () => {
    const { getRegisteredTools } = await import("../src/core/registry.js");
    expect(getRegisteredTools).toBeDefined();
    expect(getRegisteredTools()).toBeInstanceOf(Map);
  });

  it("should register tools on import", async () => {
    await import("../src/loader.js");
    const { getRegisteredTools } = await import("../src/core/registry.js");
    const tools = getRegisteredTools();
    expect(tools.size).toBeGreaterThan(0);
  });
});
