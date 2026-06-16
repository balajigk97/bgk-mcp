# BGK MCP Server

Personal MCP (Model Context Protocol) server with multi-agent support, extensible tool platform.

## Features

- **Multi-transport**: stdio (for VS Code Copilot, Claude Desktop) + HTTP/SSE (for web access)
- **Tool System**: Decorator-based auto-discovery with Zod schema validation
- **Multi-Agent**: Create, manage, and invoke AI agents with customizable roles
- **Extensible**: Easy scaffolding for new tools via `bun run new:tool`

## Built-in Tools

| Category | Tool | Description |
|----------|------|-------------|
| web | web-search | Search the web for information |
| file-ops | file-read | Read file contents |
| file-ops | file-write | Write content to files |
| file-ops | file-list | List directory contents |
| database | db-query | Execute PostgreSQL queries |
| code-helpers | shell-exec | Run shell commands |
| code-helpers | git-helper | Common git operations |
| agents | agent-create | Create a new agent |
| agents | agent-list | List registered agents |
| agents | agent-run | Execute an agent task |
| agents | agent-delete | Remove an agent |

## Quick Start

```bash
# Install dependencies
bun install

# Run in stdio mode (for VS Code / Claude Desktop)
bun run dev

# Run in HTTP mode (for web access)
bun run dev:http

# Build binary
bun run build
```

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

## Adding New Tools

```bash
bun run new:tool
```

This scaffolds the tool with proper structure, schema, and tests.

## VS Code Integration

Add to your `mcp.json`:

```json
{
  "servers": {
    "bgk-mcp": {
      "type": "stdio",
      "command": "bun",
      "args": ["run", "C:/Users/BPRAKASH/Downloads/personal-git/bgk-mcp/src/mcp.ts"]
    }
  }
}
```

## Architecture

```
src/
├── mcp.ts              # Entry point
├── loader.ts           # Auto-generated tool imports
├── core/
│   ├── server.ts       # MCP server setup & routing
│   ├── registry.ts     # Tool registry with decorators
│   └── decorators.ts   # @Tool, @CatchErrors
├── tools/
│   ├── web-search/     # Web search tool
│   ├── file-ops/       # File operations
│   ├── database/       # Database queries
│   ├── code-helpers/   # Shell & git helpers
│   └── agents/         # Multi-agent management
├── transports/
│   └── http.ts         # HTTP/SSE transport
├── types/
│   └── index.ts        # Shared types
└── utils/
    └── zod-to-json.ts  # Schema conversion
```

## Testing

```bash
bun test
bun test --coverage
```
