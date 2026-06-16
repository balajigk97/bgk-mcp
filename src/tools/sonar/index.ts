import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const analyzeProjectSchema = z.object({
  projectKey: z.string().describe("SonarQube project key"),
  branch: z.string().optional().describe("Branch name (default: main)"),
});

const getIssuesSchema = z.object({
  projectKey: z.string().describe("SonarQube project key"),
  severities: z.string().optional().describe("Comma-separated: BLOCKER,CRITICAL,MAJOR,MINOR,INFO"),
  types: z.string().optional().describe("Comma-separated: BUG,VULNERABILITY,CODE_SMELL"),
  statuses: z.string().optional().describe("Comma-separated: OPEN,CONFIRMED,RESOLVED,CLOSED"),
  ps: z.number().int().default(25).describe("Page size"),
});

type AnalyzeProjectParams = z.infer<typeof analyzeProjectSchema>;
type GetIssuesParams = z.infer<typeof getIssuesSchema>;

function getSonarConfig(): { baseUrl: string; headers: Record<string, string> } {
  const url = process.env.SONARQUBE_URL;
  const token = process.env.SONARQUBE_TOKEN;
  if (!url || !token) throw new Error("SONARQUBE_URL and SONARQUBE_TOKEN must be set");
  return {
    baseUrl: url,
    headers: { Authorization: `Basic ${Buffer.from(`${token}:`).toString("base64")}` },
  };
}

/**
 * Get SonarQube project analysis
 */
@Tool({
  id: "sonar-analyze-project",
  name: "sonarAnalyzeProject",
  description: "Get SonarQube project quality metrics and analysis status",
  category: "sonar",
  parameters: analyzeProjectSchema,
  envVars: ["SONARQUBE_URL", "SONARQUBE_TOKEN"],
})
class SonarAnalyzeProjectTool implements ToolHandler {
  @CatchErrors()
  async execute(args: AnalyzeProjectParams): Promise<string> {
    const { baseUrl, headers } = getSonarConfig();
    const params: Record<string, string> = { component: args.projectKey };
    if (args.branch) params.branch = args.branch;

    const { data } = await axios.get(`${baseUrl}/api/measures/component`, {
      headers,
      params: {
        ...params,
        metricKeys: "bugs,vulnerabilities,code_smells,coverage,duplicated_lines_density,ncloc,reliability_rating,security_rating,sqale_rating",
      },
    });

    const measures: Record<string, string> = {};
    data.component?.measures?.forEach((m: any) => {
      measures[m.metric] = m.value;
    });

    return JSON.stringify({ project: args.projectKey, measures }, null, 2);
  }
}

/**
 * Get SonarQube issues
 */
@Tool({
  id: "sonar-get-issues",
  name: "sonarGetIssues",
  description: "Get issues from a SonarQube project (bugs, vulnerabilities, code smells)",
  category: "sonar",
  parameters: getIssuesSchema,
  envVars: ["SONARQUBE_URL", "SONARQUBE_TOKEN"],
})
class SonarGetIssuesTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetIssuesParams): Promise<string> {
    const { baseUrl, headers } = getSonarConfig();
    const params: Record<string, string | number> = {
      componentKeys: args.projectKey,
      ps: args.ps,
    };
    if (args.severities) params.severities = args.severities;
    if (args.types) params.types = args.types;
    if (args.statuses) params.statuses = args.statuses;

    const { data } = await axios.get(`${baseUrl}/api/issues/search`, { headers, params });
    const issues = data.issues?.map((i: any) => ({
      key: i.key,
      type: i.type,
      severity: i.severity,
      message: i.message,
      component: i.component,
      line: i.line,
      status: i.status,
    }));

    return JSON.stringify({ total: data.total, issues }, null, 2);
  }
}

export { SonarAnalyzeProjectTool, SonarGetIssuesTool };

