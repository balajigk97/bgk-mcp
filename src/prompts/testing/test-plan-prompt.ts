import { Prompt, CatchErrors } from "../../core/index.js";
import type { PromptHandler } from "../../core/prompts.js";

/**
 * Test plan generation prompt
 */
@Prompt({
  id: "test-plan",
  name: "Generate Test Plan",
  description: "Generate a comprehensive test plan for a given feature or codebase",
  category: "testing",
  arguments: [
    { name: "file_path", description: "Path to the code under test", required: true },
    { name: "framework", description: "Test framework (jest, vitest, bun:test, mocha, etc.)", required: false },
  ],
})
class TestPlanPrompt implements PromptHandler {
  @CatchErrors()
  async load(args: Record<string, string>): Promise<string> {
    const framework = args.framework ? `\nTest framework: ${args.framework}` : "";
    return `You are a QA engineer creating a comprehensive test plan.

Analyze the code at: ${args.file_path}${framework}

Generate a test plan covering:

1. **Unit Tests** — Test individual functions/methods in isolation
   - Happy path scenarios
   - Edge cases (empty inputs, boundary values, null/undefined)
   - Error conditions and exception handling

2. **Integration Tests** — Test interactions between components
   - API contract verification
   - Database interactions
   - External service calls (with mocks)

3. **Test Cases Table** — For each test:
   | # | Category | Description | Input | Expected Output | Priority |
   |---|----------|-------------|-------|-----------------|----------|

4. **Mock Strategy** — What needs to be mocked and why

5. **Coverage Goals** — Which lines/branches are critical to cover

Output actual test code for the top 5 highest-priority test cases.`;
  }
}

export { TestPlanPrompt };
