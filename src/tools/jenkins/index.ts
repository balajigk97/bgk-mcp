import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const listBuildSchema = z.object({
  jobPath: z.string().describe("Jenkins job path (e.g., folder/job-name)"),
  limit: z.number().int().default(10).describe("Number of builds to return"),
});

const getBuildSchema = z.object({
  jobPath: z.string().describe("Jenkins job path"),
  buildNumber: z.number().int().describe("Build number"),
});

const triggerBuildSchema = z.object({
  jobPath: z.string().describe("Jenkins job path to trigger"),
  parameters: z.record(z.string()).optional().describe("Build parameters"),
});

type ListBuildParams = z.infer<typeof listBuildSchema>;
type GetBuildParams = z.infer<typeof getBuildSchema>;
type TriggerBuildParams = z.infer<typeof triggerBuildSchema>;

function getJenkinsConfig(): { baseUrl: string; auth: { username: string; password: string } } {
  const url = process.env.JENKINS_URL;
  const user = process.env.JENKINS_USER;
  const token = process.env.JENKINS_TOKEN;
  if (!url || !user || !token) throw new Error("JENKINS_URL, JENKINS_USER, and JENKINS_TOKEN must be set");
  return { baseUrl: url, auth: { username: user, password: token } };
}

/**
 * List recent builds
 */
@Tool({
  id: "jenkins-list-builds",
  name: "jenkinsListBuilds",
  description: "List recent builds for a Jenkins job",
  category: "jenkins",
  parameters: listBuildSchema,
  envVars: ["JENKINS_URL", "JENKINS_USER", "JENKINS_TOKEN"],
})
class JenkinsListBuildsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ListBuildParams): Promise<string> {
    const { baseUrl, auth } = getJenkinsConfig();
    const { data } = await axios.get(
      `${baseUrl}/job/${args.jobPath.replace(/\//g, "/job/")}/api/json?tree=builds[number,result,timestamp,duration,displayName]{0,${args.limit}}`,
      { auth }
    );

    const builds = data.builds?.map((b: any) => ({
      number: b.number,
      result: b.result,
      displayName: b.displayName,
      duration: `${Math.round(b.duration / 1000)}s`,
      timestamp: new Date(b.timestamp).toISOString(),
    }));
    return JSON.stringify(builds, null, 2);
  }
}

/**
 * Get build details
 */
@Tool({
  id: "jenkins-get-build",
  name: "jenkinsGetBuild",
  description: "Get detailed information about a specific Jenkins build",
  category: "jenkins",
  parameters: getBuildSchema,
  envVars: ["JENKINS_URL", "JENKINS_USER", "JENKINS_TOKEN"],
})
class JenkinsGetBuildTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetBuildParams): Promise<string> {
    const { baseUrl, auth } = getJenkinsConfig();
    const { data } = await axios.get(
      `${baseUrl}/job/${args.jobPath.replace(/\//g, "/job/")}/${args.buildNumber}/api/json`,
      { auth }
    );
    return JSON.stringify({
      number: data.number,
      result: data.result,
      displayName: data.displayName,
      duration: `${Math.round(data.duration / 1000)}s`,
      timestamp: new Date(data.timestamp).toISOString(),
      building: data.building,
      url: data.url,
      changes: data.changeSets?.flatMap((cs: any) => cs.items?.map((i: any) => ({ msg: i.msg, author: i.author?.fullName }))),
    }, null, 2);
  }
}

/**
 * Trigger a Jenkins build
 */
@Tool({
  id: "jenkins-trigger-build",
  name: "jenkinsTriggerBuild",
  description: "Trigger a Jenkins build with optional parameters",
  category: "jenkins",
  parameters: triggerBuildSchema,
  envVars: ["JENKINS_URL", "JENKINS_USER", "JENKINS_TOKEN"],
})
class JenkinsTriggerBuildTool implements ToolHandler {
  @CatchErrors()
  async execute(args: TriggerBuildParams): Promise<string> {
    const { baseUrl, auth } = getJenkinsConfig();
    const jobUrl = `${baseUrl}/job/${args.jobPath.replace(/\//g, "/job/")}`;

    if (args.parameters && Object.keys(args.parameters).length > 0) {
      await axios.post(`${jobUrl}/buildWithParameters`, null, {
        auth,
        params: args.parameters,
      });
    } else {
      await axios.post(`${jobUrl}/build`, null, { auth });
    }

    return JSON.stringify({ message: `Build triggered for ${args.jobPath}` });
  }
}

export { JenkinsGetBuildTool, JenkinsListBuildsTool, JenkinsTriggerBuildTool };

