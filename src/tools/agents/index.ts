import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";
import type { AgentConfig } from "../../types/index.js";

/** In-memory agent registry */
const agents: Map<string, AgentConfig> = new Map();

const createAgentSchema = z.object({
  id: z.string().describe("Unique identifier for the agent"),
  name: z.string().describe("Display name of the agent"),
  description: z.string().describe("What this agent does"),
  model: z.string().optional().describe("LLM model to use (e.g., gpt-4, claude-3-opus)"),
  systemPrompt: z.string().optional().describe("System prompt for the agent"),
  tools: z.array(z.string()).optional().describe("Tool IDs this agent can use"),
});

const listAgentsSchema = z.object({});

const runAgentSchema = z.object({
  agentId: z.string().describe("ID of the agent to run"),
  message: z.string().describe("Message/task to send to the agent"),
  context: z.string().optional().describe("Additional context for the agent"),
});

const deleteAgentSchema = z.object({
  agentId: z.string().describe("ID of the agent to delete"),
});

type CreateAgentParams = z.infer<typeof createAgentSchema>;
type RunAgentParams = z.infer<typeof runAgentSchema>;
type DeleteAgentParams = z.infer<typeof deleteAgentSchema>;

/**
 * Create and register a new agent
 */
@Tool({
  id: "agent-create",
  name: "agentCreate",
  description: "Create a new agent with a specific role, model, system prompt, and allowed tools",
  category: "agents",
  parameters: createAgentSchema,
})
class AgentCreateTool implements ToolHandler {
  @CatchErrors()
  async execute(params: unknown): Promise<any> {
    const config = params as CreateAgentParams;

    if (agents.has(config.id)) {
      return {
        content: [{ type: "text", text: `Agent '${config.id}' already exists. Delete it first to recreate.` }],
        isError: true,
      };
    }

    agents.set(config.id, config);

    return {
      content: [
        {
          type: "text",
          text: `Agent '${config.name}' (${config.id}) created successfully.\nModel: ${config.model || "default"}\nTools: ${config.tools?.join(", ") || "all"}`,
        },
      ],
    };
  }
}

/**
 * List all registered agents
 */
@Tool({
  id: "agent-list",
  name: "agentList",
  description: "List all registered agents with their configurations",
  category: "agents",
  parameters: listAgentsSchema,
})
class AgentListTool implements ToolHandler {
  @CatchErrors()
  async execute(_params: unknown): Promise<any> {
    if (agents.size === 0) {
      return {
        content: [{ type: "text", text: "No agents registered. Use agent-create to add one." }],
      };
    }

    const agentList = Array.from(agents.values()).map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description,
      model: a.model || "default",
      tools: a.tools || "all",
    }));

    return {
      content: [{ type: "text", text: JSON.stringify(agentList, null, 2) }],
    };
  }
}

/**
 * Run/invoke an agent with a message
 */
@Tool({
  id: "agent-run",
  name: "agentRun",
  description: "Send a message/task to a registered agent for execution",
  category: "agents",
  parameters: runAgentSchema,
})
class AgentRunTool implements ToolHandler {
  @CatchErrors()
  async execute(params: unknown): Promise<any> {
    const { agentId, message, context } = params as RunAgentParams;

    const agent = agents.get(agentId);
    if (!agent) {
      return {
        content: [{ type: "text", text: `Agent '${agentId}' not found. Use agent-list to see available agents.` }],
        isError: true,
      };
    }

    const apiKey = process.env.AGENT_API_KEY;
    if (!apiKey) {
      return {
        content: [
          {
            type: "text",
            text: `AGENT_API_KEY not configured. Set it in .env to enable agent execution.`,
          },
        ],
        isError: true,
      };
    }

    // Build the agent request
    const messages = [
      ...(agent.systemPrompt ? [{ role: "system", content: agent.systemPrompt }] : []),
      ...(context ? [{ role: "system", content: `Context: ${context}` }] : []),
      { role: "user", content: message },
    ];

    // Call the configured model API
    const { default: axios } = await import("axios");
    const model = agent.model || process.env.AGENT_MODEL || "gpt-4";

    const response = await axios.post(
      "https://api.openai.com/v1/chat/completions",
      {
        model,
        messages,
        max_tokens: 4096,
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      }
    );

    const reply = response.data.choices[0]?.message?.content || "(no response)";

    return {
      content: [
        {
          type: "text",
          text: `[Agent: ${agent.name}]\n\n${reply}`,
        },
      ],
    };
  }
}

/**
 * Delete a registered agent
 */
@Tool({
  id: "agent-delete",
  name: "agentDelete",
  description: "Remove a registered agent",
  category: "agents",
  parameters: deleteAgentSchema,
})
class AgentDeleteTool implements ToolHandler {
  @CatchErrors()
  async execute(params: unknown): Promise<any> {
    const { agentId } = params as DeleteAgentParams;

    if (!agents.has(agentId)) {
      return {
        content: [{ type: "text", text: `Agent '${agentId}' not found.` }],
        isError: true,
      };
    }

    agents.delete(agentId);
    return {
      content: [{ type: "text", text: `Agent '${agentId}' deleted.` }],
    };
  }
}

export { AgentCreateTool, AgentDeleteTool, AgentListTool, AgentRunTool };

