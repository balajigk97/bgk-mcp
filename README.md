# BGK MCP Server

Personal MCP (Model Context Protocol) server with multi-agent support, extensible tool platform.

## Features

- **Multi-transport**: stdio (for VS Code Copilot, Claude Desktop) + HTTP/SSE (for web access)
- **Tool System**: Decorator-based auto-discovery with Zod schema validation
- **Multi-Agent**: Create, manage, and invoke AI agents with customizable roles
- **Extensible**: Easy scaffolding for new tools via `bun run new:tool`
- **Cross-Platform**: Works on Windows, macOS, and Linux

## Prerequisites

- [Bun](https://bun.sh/) v1.3.11 or later
- Node.js 22+ (optional, for fallback)
- Git

---

## Setup (Complete Steps)

### 1. Install Bun

**macOS / Linux:**
```bash
curl -fsSL https://bun.sh/install | bash
```

**Windows:**
```powershell
irm bun.sh/install.ps1 | iex
```

Verify installation:
```bash
bun --version
```

### 2. Clone or Copy the Project

```bash
# If using git
git clone <your-repo-url> ~/bgk-mcp
cd ~/bgk-mcp

# Or on Windows
git clone <your-repo-url> C:\Users\BPRAKASH\Downloads\personal-git\bgk-mcp
cd C:\Users\BPRAKASH\Downloads\personal-git\bgk-mcp
```

### 3. Install Dependencies

```bash
bun install
```

### 4. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your values:

| Variable | Purpose | Required |
|----------|---------|----------|
| `DATABASE_URL` | PostgreSQL connection string | For db-query tool |
| `SEARCH_API_KEY` | Google Custom Search API key | For web-search tool |
| `SEARCH_ENGINE_ID` | Google Programmable Search Engine ID | For web-search tool |
| `GITHUB_TOKEN` | GitHub Personal Access Token | For code-helpers |
| `AGENT_API_KEY` | OpenAI/Anthropic API key | For agent-run tool |
| `AGENT_MODEL` | Default model (e.g., gpt-4, claude-3-opus) | For agent-run tool |
| `PORT` | HTTP server port (default: 3100) | Optional |
| `HOST` | HTTP server host (default: localhost) | Optional |

### 5. Verify Setup

```bash
# Type check
bun x tsc --noEmit --skipLibCheck

# Start in HTTP mode to test
bun run dev:http
# Expected output: [bgk-mcp] HTTP server running at http://localhost:3100

# Test health endpoint (in another terminal)
curl http://localhost:3100/health
# Expected: {"status":"ok","server":"bgk-mcp"}
```

### 6. Run Tests

```bash
bun test
```

---

## Connect to MCP Clients

### VS Code Copilot (Windows)

Edit `%APPDATA%\Code\User\mcp.json`:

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

### VS Code Copilot (macOS)

Edit `~/Library/Application Support/Code/User/mcp.json`:

```json
{
  "servers": {
    "bgk-mcp": {
      "type": "stdio",
      "command": "bun",
      "args": ["run", "/Users/YOUR_USERNAME/bgk-mcp/src/mcp.ts"]
    }
  }
}
```

### Claude Desktop (macOS)

Edit `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "bgk-mcp": {
      "command": "bun",
      "args": ["run", "/Users/YOUR_USERNAME/bgk-mcp/src/mcp.ts"]
    }
  }
}
```

### Claude Desktop (Windows)

Edit `%APPDATA%\Claude\claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "bgk-mcp": {
      "command": "bun",
      "args": ["run", "C:/Users/BPRAKASH/Downloads/personal-git/bgk-mcp/src/mcp.ts"]
    }
  }
}
```

### Cursor IDE

Add to `.cursor/mcp.json` in your project or global config:

```json
{
  "mcpServers": {
    "bgk-mcp": {
      "command": "bun",
      "args": ["run", "/path/to/bgk-mcp/src/mcp.ts"]
    }
  }
}
```

---

## Running the Server

| Command | Description |
|---------|-------------|
| `bun run dev` | stdio mode with hot reload (for MCP clients) |
| `bun run dev:http` | HTTP mode with hot reload (for web/API access) |
| `bun run start` | stdio mode (production) |
| `bun run start:http` | HTTP mode (production) |
| `bun run build` | Build to dist/ |

---

## Built-in Tools

| Category | Tool ID | Description |
|----------|---------|-------------|
| web | `web-search` | Search the web for information |
| file-ops | `file-read` | Read file contents |
| file-ops | `file-write` | Write content to files |
| file-ops | `file-list` | List directory contents |
| database | `db-query` | Execute PostgreSQL queries (with safety guards) |
| code-helpers | `shell-exec` | Run shell commands (blocks dangerous patterns) |
| code-helpers | `git-helper` | Git status, log, diff, branch, stash |
| agents | `agent-create` | Create a new AI agent with custom config |
| agents | `agent-list` | List all registered agents |
| agents | `agent-run` | Send a task to an agent |
| agents | `agent-delete` | Remove a registered agent |

---

## Adding New Tools

```bash
bun run new:tool
```

This prompts you for tool ID, name, description, and category, then scaffolds:
- `src/tools/<tool-id>/index.ts` — Implementation
- `src/tools/<tool-id>/<tool-id>.test.ts` — Test file

After adding, regenerate the loader:
```bash
bun run generate:tools
```

---

## Multi-Agent System

Create specialized agents that can use subsets of your tools:

```
1. Create an agent:    agent-create (id, name, model, systemPrompt, tools)
2. List agents:        agent-list
3. Run an agent:       agent-run (agentId, message, context)
4. Delete an agent:    agent-delete (agentId)
```

Agents persist in-memory during the server session. Configure `AGENT_API_KEY` and `AGENT_MODEL` in `.env`.

---

## Architecture

```
bgk-mcp/
├── src/
│   ├── mcp.ts              # Entry point - parses args, starts server
│   ├── loader.ts           # Auto-generated tool imports
│   ├── core/
│   │   ├── server.ts       # MCP server setup & request routing
│   │   ├── registry.ts     # Tool registry with @Tool decorator
│   │   ├── decorators.ts   # @Tool, @CatchErrors decorators
│   │   └── index.ts        # Core exports
│   ├── tools/
│   │   ├── web-search/     # Web search tool
│   │   ├── file-ops/       # File read/write/list
│   │   ├── database/       # PostgreSQL queries
│   │   ├── code-helpers/   # Shell exec & git helpers
│   │   └── agents/         # Multi-agent CRUD & execution
│   ├── transports/
│   │   └── http.ts         # Express + SSE transport
│   ├── types/
│   │   └── index.ts        # Shared TypeScript types
│   └── utils/
│       └── zod-to-json.ts  # Zod → JSON Schema converter
├── scripts/
│   ├── generate-tool-loader.ts  # Regenerates loader.ts
│   └── new-tool.ts              # Scaffolds new tools
├── tests/
│   └── server.test.ts     # Server integration tests
├── .env.example            # Environment template
├── package.json
├── tsconfig.json
└── bunfig.toml
```

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `bun: command not found` | Restart terminal after installing Bun, or add `~/.bun/bin` to PATH |
| Server won't start | Check `bun install` completed successfully |
| Tools not showing in client | Ensure the path in mcp.json/claude config is absolute and correct |
| `SEARCH_API_KEY not set` | Add keys to `.env` file |
| `Cannot find module` | Run `bun install` again |
| Port already in use | Change `PORT` in `.env` or kill the process on 3100 |

---

## All Commands

```bash
bun run dev           # Dev mode (stdio + hot reload)
bun run dev:http      # Dev mode (HTTP + hot reload)
bun run start         # Production stdio
bun run start:http    # Production HTTP
bun run build         # Build binary
bun run test          # Run tests
bun run test:coverage # Tests with coverage
bun run typecheck     # TypeScript checks
bun run new:tool      # Scaffold a new tool
bun run generate:tools # Regenerate tool loader
bun run lint          # ESLint
bun run format        # Prettier
```
