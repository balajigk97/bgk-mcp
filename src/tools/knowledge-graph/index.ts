import { existsSync } from "fs";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { z } from "zod";
import { BGK_MCP_DIR } from "../../config.js";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

interface KnowledgeNode {
  id: string;
  name: string;
  type: string;
  properties: Record<string, string>;
  observations: string[];
}

interface KnowledgeEdge {
  source: string;
  target: string;
  relation: string;
}

interface KnowledgeGraph {
  nodes: KnowledgeNode[];
  edges: KnowledgeEdge[];
}

const GRAPH_FILE = path.join(BGK_MCP_DIR, "knowledge-graph.json");

async function loadGraph(): Promise<KnowledgeGraph> {
  try {
    if (!existsSync(GRAPH_FILE)) return { nodes: [], edges: [] };
    const data = await readFile(GRAPH_FILE, "utf-8");
    return JSON.parse(data) as KnowledgeGraph;
  } catch {
    return { nodes: [], edges: [] };
  }
}

async function saveGraph(graph: KnowledgeGraph): Promise<void> {
  const dir = path.dirname(GRAPH_FILE);
  if (!existsSync(dir)) await mkdir(dir, { recursive: true });
  await writeFile(GRAPH_FILE, JSON.stringify(graph, null, 2), "utf-8");
}

const addNodeSchema = z.object({
  name: z.string().describe("Entity name"),
  type: z.string().describe("Entity type (e.g., Person, Project, Concept)"),
  properties: z.record(z.string()).optional().describe("Key-value properties"),
  observations: z.array(z.string()).optional().describe("Observations about this entity"),
});

const addEdgeSchema = z.object({
  source: z.string().describe("Source entity name"),
  target: z.string().describe("Target entity name"),
  relation: z.string().describe("Relationship type (e.g., works_on, depends_on, knows)"),
});

const searchSchema = z.object({
  query: z.string().describe("Search query (searches names, types, and observations)"),
});

const addObservationSchema = z.object({
  entityName: z.string().describe("Name of the entity to add observation to"),
  observation: z.string().describe("New observation to add"),
});

type AddNodeParams = z.infer<typeof addNodeSchema>;
type AddEdgeParams = z.infer<typeof addEdgeSchema>;
type SearchParams = z.infer<typeof searchSchema>;
type AddObservationParams = z.infer<typeof addObservationSchema>;

/**
 * Add a node to the knowledge graph
 */
@Tool({
  id: "kg-add-node",
  name: "knowledgeGraphAddNode",
  description: "Add an entity (node) to the persistent knowledge graph",
  category: "knowledge-graph",
  parameters: addNodeSchema,
  includeByDefault: true,
})
class KGAddNodeTool implements ToolHandler {
  @CatchErrors()
  async execute(args: AddNodeParams): Promise<string> {
    const graph = await loadGraph();
    const existing = graph.nodes.find((n) => n.name === args.name);

    if (existing) {
      // Merge properties and observations
      if (args.properties) Object.assign(existing.properties, args.properties);
      if (args.observations) existing.observations.push(...args.observations);
      await saveGraph(graph);
      return JSON.stringify({ message: `Updated existing node: ${args.name}`, node: existing });
    }

    const node: KnowledgeNode = {
      id: `node_${Date.now()}`,
      name: args.name,
      type: args.type,
      properties: args.properties || {},
      observations: args.observations || [],
    };

    graph.nodes.push(node);
    await saveGraph(graph);
    return JSON.stringify({ message: `Created node: ${args.name}`, node });
  }
}

/**
 * Add an edge (relationship) to the knowledge graph
 */
@Tool({
  id: "kg-add-edge",
  name: "knowledgeGraphAddEdge",
  description: "Add a relationship (edge) between two entities in the knowledge graph",
  category: "knowledge-graph",
  parameters: addEdgeSchema,
  includeByDefault: true,
})
class KGAddEdgeTool implements ToolHandler {
  @CatchErrors()
  async execute(args: AddEdgeParams): Promise<string> {
    const graph = await loadGraph();

    const sourceNode = graph.nodes.find((n) => n.name === args.source);
    const targetNode = graph.nodes.find((n) => n.name === args.target);
    if (!sourceNode) throw new Error(`Source entity '${args.source}' not found`);
    if (!targetNode) throw new Error(`Target entity '${args.target}' not found`);

    graph.edges.push({ source: args.source, target: args.target, relation: args.relation });
    await saveGraph(graph);
    return JSON.stringify({ message: `Added edge: ${args.source} --[${args.relation}]--> ${args.target}` });
  }
}

/**
 * Search the knowledge graph
 */
@Tool({
  id: "kg-search",
  name: "knowledgeGraphSearch",
  description: "Search the knowledge graph for entities and their relationships",
  category: "knowledge-graph",
  parameters: searchSchema,
  includeByDefault: true,
})
class KGSearchTool implements ToolHandler {
  @CatchErrors()
  async execute(args: SearchParams): Promise<string> {
    const graph = await loadGraph();
    const q = args.query.toLowerCase();

    const matchingNodes = graph.nodes.filter(
      (n) =>
        n.name.toLowerCase().includes(q) ||
        n.type.toLowerCase().includes(q) ||
        n.observations.some((o) => o.toLowerCase().includes(q)) ||
        Object.values(n.properties).some((v) => v.toLowerCase().includes(q))
    );

    const matchingEdges = graph.edges.filter(
      (e) =>
        e.source.toLowerCase().includes(q) ||
        e.target.toLowerCase().includes(q) ||
        e.relation.toLowerCase().includes(q)
    );

    return JSON.stringify({ nodes: matchingNodes, edges: matchingEdges }, null, 2);
  }
}

/**
 * Add an observation to an existing entity
 */
@Tool({
  id: "kg-add-observation",
  name: "knowledgeGraphAddObservation",
  description: "Add an observation to an existing entity in the knowledge graph",
  category: "knowledge-graph",
  parameters: addObservationSchema,
  includeByDefault: true,
})
class KGAddObservationTool implements ToolHandler {
  @CatchErrors()
  async execute(args: AddObservationParams): Promise<string> {
    const graph = await loadGraph();
    const node = graph.nodes.find((n) => n.name === args.entityName);
    if (!node) throw new Error(`Entity '${args.entityName}' not found`);

    node.observations.push(args.observation);
    await saveGraph(graph);
    return JSON.stringify({ message: `Added observation to ${args.entityName}`, node });
  }
}

export { KGAddEdgeTool, KGAddNodeTool, KGAddObservationTool, KGSearchTool };

