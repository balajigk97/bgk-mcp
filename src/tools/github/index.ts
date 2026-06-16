import axios from "axios";
import { z } from "zod";
import { CatchErrors, Tool } from "../../core/index.js";
import type { ToolHandler } from "../../core/registry.js";

const baseSchema = {
  owner: z.string().describe("Repository owner/org"),
  repo: z.string().describe("Repository name"),
};

const getRepoSchema = z.object({ ...baseSchema });

const listPRsSchema = z.object({
  ...baseSchema,
  state: z.enum(["open", "closed", "all"]).default("open").describe("PR state filter"),
  perPage: z.number().int().min(1).max(100).default(10).describe("Results per page"),
});

const getIssuesSchema = z.object({
  ...baseSchema,
  state: z.enum(["open", "closed", "all"]).default("open").describe("Issue state filter"),
  labels: z.string().optional().describe("Comma-separated labels to filter by"),
  perPage: z.number().int().min(1).max(100).default(10).describe("Results per page"),
});

const searchCodeSchema = z.object({
  query: z.string().describe("Search query (GitHub code search syntax)"),
  perPage: z.number().int().min(1).max(100).default(10).describe("Results per page"),
});

type GetRepoParams = z.infer<typeof getRepoSchema>;
type ListPRsParams = z.infer<typeof listPRsSchema>;
type GetIssuesParams = z.infer<typeof getIssuesSchema>;
type SearchCodeParams = z.infer<typeof searchCodeSchema>;

function getHeaders(): Record<string, string> {
  const token = process.env.GITHUB_TOKEN;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "bgk-mcp",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

const API_BASE = process.env.GITHUB_API_URL || "https://api.github.com";

/**
 * Get repository information
 */
@Tool({
  id: "github-get-repo",
  name: "githubGetRepo",
  description: "Get GitHub repository information including stars, forks, and language",
  category: "github",
  parameters: getRepoSchema,
  envVars: ["GITHUB_TOKEN"],
})
class GitHubGetRepoTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetRepoParams): Promise<string> {
    const { data } = await axios.get(`${API_BASE}/repos/${args.owner}/${args.repo}`, { headers: getHeaders() });
    return JSON.stringify({
      name: data.full_name,
      description: data.description,
      stars: data.stargazers_count,
      forks: data.forks_count,
      language: data.language,
      defaultBranch: data.default_branch,
      openIssues: data.open_issues_count,
      updatedAt: data.updated_at,
    });
  }
}

/**
 * List pull requests
 */
@Tool({
  id: "github-list-prs",
  name: "githubListPRs",
  description: "List pull requests for a GitHub repository",
  category: "github",
  parameters: listPRsSchema,
  envVars: ["GITHUB_TOKEN"],
})
class GitHubListPRsTool implements ToolHandler {
  @CatchErrors()
  async execute(args: ListPRsParams): Promise<string> {
    const { data } = await axios.get(`${API_BASE}/repos/${args.owner}/${args.repo}/pulls`, {
      headers: getHeaders(),
      params: { state: args.state, per_page: args.perPage },
    });
    const prs = data.map((pr: any) => ({
      number: pr.number,
      title: pr.title,
      state: pr.state,
      author: pr.user?.login,
      createdAt: pr.created_at,
      updatedAt: pr.updated_at,
      draft: pr.draft,
    }));
    return JSON.stringify(prs, null, 2);
  }
}

/**
 * List issues
 */
@Tool({
  id: "github-list-issues",
  name: "githubListIssues",
  description: "List issues for a GitHub repository",
  category: "github",
  parameters: getIssuesSchema,
  envVars: ["GITHUB_TOKEN"],
})
class GitHubListIssuesTool implements ToolHandler {
  @CatchErrors()
  async execute(args: GetIssuesParams): Promise<string> {
    const params: Record<string, string | number> = { state: args.state, per_page: args.perPage };
    if (args.labels) params.labels = args.labels;

    const { data } = await axios.get(`${API_BASE}/repos/${args.owner}/${args.repo}/issues`, {
      headers: getHeaders(),
      params,
    });
    const issues = data
      .filter((i: any) => !i.pull_request) // exclude PRs
      .map((i: any) => ({
        number: i.number,
        title: i.title,
        state: i.state,
        author: i.user?.login,
        labels: i.labels?.map((l: any) => l.name),
        createdAt: i.created_at,
      }));
    return JSON.stringify(issues, null, 2);
  }
}

/**
 * Search code on GitHub
 */
@Tool({
  id: "github-search-code",
  name: "githubSearchCode",
  description: "Search code across GitHub repositories",
  category: "github",
  parameters: searchCodeSchema,
  envVars: ["GITHUB_TOKEN"],
})
class GitHubSearchCodeTool implements ToolHandler {
  @CatchErrors()
  async execute(args: SearchCodeParams): Promise<string> {
    const { data } = await axios.get(`${API_BASE}/search/code`, {
      headers: getHeaders(),
      params: { q: args.query, per_page: args.perPage },
    });
    const results = data.items?.map((item: any) => ({
      name: item.name,
      path: item.path,
      repo: item.repository?.full_name,
      url: item.html_url,
    }));
    return JSON.stringify({ totalCount: data.total_count, results }, null, 2);
  }
}

export { GitHubGetRepoTool, GitHubListIssuesTool, GitHubListPRsTool, GitHubSearchCodeTool };

