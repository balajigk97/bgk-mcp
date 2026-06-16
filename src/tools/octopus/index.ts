import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const listProjectsSchema = z.object({
  take: z.number().int().default(30).describe("Number of projects to return"),
  skip: z.number().int().default(0).describe("Number to skip"),
});

const getDeploymentSchema = z.object({
  projectSlug: z.string().describe("Octopus project slug or ID"),
  environment: z.string().optional().describe("Environment name to filter"),
  take: z.number().int().default(10).describe("Max deployments to return"),
});

const getProjectProcessSchema = z.object({
  projectSlug: z.string().describe("Octopus project slug or ID"),
});

type ListProjectsParams = z.infer<typeof listProjectsSchema>;
type GetDeploymentParams = z.infer<typeof getDeploymentSchema>;
type GetProjectProcessParams = z.infer<typeof getProjectProcessSchema>;

function getOctopusConfig(): { baseUrl: string; headers: Record<string, string> } {
  const url = process.env.OCTOPUS_API_URL;
  const key = process.env.OCTOPUS_API_KEY;
  if (!url || !key) throw new Error("OCTOPUS_API_URL and OCTOPUS_API_KEY must be set");
  return { baseUrl: url.replace(/\/$/, ""), headers: { "X-Octopus-ApiKey": key } };
}

/**
 * List Octopus Deploy projects
 */
@Tool({
  id: "octopus-list-projects",
  name: "octopusListProjects",
  description: "List projects in Octopus Deploy",
  category: "octopus",
  parameters: listProjectsSchema,
  envVars: ["OCTOPUS_API_URL", "OCTOPUS_API_KEY"],
})
class OctopusListProjectsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ListProjectsParams): Promise<string> {
    const { baseUrl, headers } = getOctopusConfig();
    const { data } = await axios.get(`${baseUrl}/api/projects`, {
      headers,
      params: { take: args.take, skip: args.skip },
    });
    const projects = data.Items?.map((p: any) => ({
      id: p.Id,
      name: p.Name,
      slug: p.Slug,
      description: p.Description,
      projectGroupId: p.ProjectGroupId,
    }));
    return JSON.stringify({ totalResults: data.TotalResults, projects }, null, 2);
  }
}

/**
 * Get Octopus Deploy deployments for a project
 */
@Tool({
  id: "octopus-get-deployments",
  name: "octopusGetDeployments",
  description: "Get recent deployments for an Octopus Deploy project",
  category: "octopus",
  parameters: getDeploymentSchema,
  envVars: ["OCTOPUS_API_URL", "OCTOPUS_API_KEY"],
})
class OctopusGetDeploymentsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetDeploymentParams): Promise<string> {
    const { baseUrl, headers } = getOctopusConfig();
    const params: Record<string, string | number> = { take: args.take };
    if (args.environment) params.environments = args.environment;

    const { data } = await axios.get(`${baseUrl}/api/deployments`, {
      headers,
      params: { ...params, projects: args.projectSlug },
    });

    const deployments = data.Items?.map((d: any) => ({
      id: d.Id,
      releaseId: d.ReleaseId,
      environmentId: d.EnvironmentId,
      created: d.Created,
      taskId: d.TaskId,
      name: d.Name,
    }));
    return JSON.stringify({ total: data.TotalResults, deployments }, null, 2);
  }
}

/**
 * Get Octopus Deploy project deployment process
 */
@Tool({
  id: "octopus-get-process",
  name: "octopusGetProcess",
  description: "Get the deployment process (steps) for an Octopus Deploy project",
  category: "octopus",
  parameters: getProjectProcessSchema,
  envVars: ["OCTOPUS_API_URL", "OCTOPUS_API_KEY"],
})
class OctopusGetProcessTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetProjectProcessParams): Promise<string> {
    const { baseUrl, headers } = getOctopusConfig();
    const { data: project } = await axios.get(`${baseUrl}/api/projects/${args.projectSlug}`, { headers });
    const { data: process } = await axios.get(`${baseUrl}/api/deploymentprocesses/${project.DeploymentProcessId}`, { headers });

    const steps = process.Steps?.map((s: any) => ({
      name: s.Name,
      condition: s.Condition,
      actions: s.Actions?.map((a: any) => ({
        name: a.Name,
        actionType: a.ActionType,
        isDisabled: a.IsDisabled,
      })),
    }));
    return JSON.stringify({ projectId: project.Id, steps }, null, 2);
  }
}

export { OctopusGetDeploymentsTool, OctopusGetProcessTool, OctopusListProjectsTool };

