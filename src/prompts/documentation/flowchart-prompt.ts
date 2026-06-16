import { Prompt, CatchErrors } from "../../core/index.js";
import type { PromptHandler } from "../../core/prompts.js";

/**
 * Flowchart generation prompt
 */
@Prompt({
  id: "flowchart",
  name: "Generate Flowchart",
  description: "Generate a Mermaid flowchart from code logic or process description",
  category: "documentation",
  arguments: [
    { name: "file_path", description: "Path to file or code to diagram", required: true },
    { name: "function_name", description: "Specific function to diagram (optional)", required: false },
  ],
})
class FlowchartPrompt implements PromptHandler {
  @CatchErrors()
  async load(args: Record<string, string>): Promise<string> {
    const fn = args.function_name ? `\nFocus on function: ${args.function_name}` : "";
    return `You are a software documentation expert.

Analyze the code at: ${args.file_path}${fn}

Generate a Mermaid flowchart that shows:
- Entry points and exit points
- Decision branches (if/else, switch)
- Loop structures
- Error handling paths
- External calls or side effects

Output format:
\`\`\`mermaid
flowchart TD
  ... your diagram here ...
\`\`\`

Use descriptive labels for each node. Color-code decision nodes differently from action nodes.
Include a brief written explanation of the flow.`;
  }
}

export { FlowchartPrompt };
