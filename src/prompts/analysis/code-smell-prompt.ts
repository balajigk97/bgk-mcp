import { Prompt, CatchErrors } from "../../core/index.js";
import type { PromptHandler } from "../../core/prompts.js";

/**
 * Code smell detection prompt
 */
@Prompt({
  id: "code-smell",
  name: "Code Smell Detection",
  description: "Detect code smells and suggest refactoring improvements",
  category: "analysis",
  arguments: [
    { name: "file_path", description: "Path to file or code to review", required: true },
  ],
})
class CodeSmellPrompt implements PromptHandler {
  @CatchErrors()
  async load(args: Record<string, string>): Promise<string> {
    return `You are a senior software architect reviewing code for quality issues.

Analyze the code at: ${args.file_path}

Detect these categories of code smells:
1. **Bloaters** — Long methods, large classes, long parameter lists, data clumps
2. **Object-Orientation Abusers** — Switch statements, temporary fields, refused bequest
3. **Change Preventers** — Divergent change, shotgun surgery, parallel inheritance
4. **Dispensables** — Comments (excessive), duplicate code, dead code, lazy class
5. **Couplers** — Feature envy, inappropriate intimacy, message chains, middle man

For each smell found:
- Smell type and severity
- Location in code
- Why it's problematic
- Suggested refactoring technique
- Refactored code example

Rate overall code quality: A (excellent) through F (needs major refactoring).`;
  }
}

export { CodeSmellPrompt };
