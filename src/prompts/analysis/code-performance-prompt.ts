import { Prompt, CatchErrors } from "../../core/index.js";
import type { PromptHandler } from "../../core/prompts.js";

/**
 * Code performance analysis prompt
 */
@Prompt({
  id: "code-performance",
  name: "Code Performance Analysis",
  description: "Analyze code for performance issues and optimization opportunities",
  category: "analysis",
  arguments: [
    { name: "file_path", description: "Path to file or code to analyze", required: true },
    { name: "runtime", description: "Runtime environment (node, browser, bun, etc.)", required: false },
  ],
})
class CodePerformancePrompt implements PromptHandler {
  @CatchErrors()
  async load(args: Record<string, string>): Promise<string> {
    const runtime = args.runtime ? `Target runtime: ${args.runtime}` : "";
    return `You are a performance optimization expert.

Analyze the code at: ${args.file_path}
${runtime}

Look for these categories of performance issues:
1. **Algorithmic Complexity** — O(n²) loops, unnecessary iterations, suboptimal data structures
2. **Memory** — memory leaks, unnecessary allocations, large object copying
3. **I/O** — blocking calls, missing parallelization, excessive network requests
4. **Caching** — missing memoization, redundant computations, cache invalidation issues
5. **Async** — unhandled promises, sequential awaits that could be parallel, resource exhaustion
6. **Bundle/Load** — dead code, unnecessary imports, tree-shaking blockers

For each finding:
- Impact: High / Medium / Low
- Location
- Current behavior and why it's slow
- Recommended fix with code example
- Expected improvement

End with a prioritized optimization plan.`;
  }
}

export { CodePerformancePrompt };
