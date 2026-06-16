import { Prompt, CatchErrors } from "../../core/index.js";
import type { PromptHandler } from "../../core/prompts.js";

/**
 * Code security review prompt
 */
@Prompt({
  id: "code-security",
  name: "Code Security Review",
  description: "Generate a security review analysis for provided code or file path",
  category: "analysis",
  arguments: [
    { name: "file_path", description: "Path to file or code to review", required: true },
    { name: "focus", description: "Specific security concern (e.g., injection, auth, crypto)", required: false },
  ],
})
class CodeSecurityPrompt implements PromptHandler {
  @CatchErrors()
  async load(args: Record<string, string>): Promise<string> {
    const focus = args.focus ? `\nFocus specifically on: ${args.focus}` : "";
    return `You are a senior security engineer performing a thorough code security review.

Analyze the code at: ${args.file_path}
${focus}

Check for these categories of vulnerabilities:
1. **Injection** — SQL injection, command injection, XSS, template injection
2. **Authentication & Authorization** — broken auth, insecure session management, privilege escalation
3. **Sensitive Data Exposure** — hardcoded secrets, logging PII, insecure storage
4. **Cryptography** — weak algorithms, improper key management, insufficient randomness
5. **Input Validation** — missing validation, type confusion, buffer overflows
6. **Error Handling** — information leakage in errors, unhandled exceptions
7. **Dependencies** — known CVEs, outdated packages, supply chain risks

For each finding, provide:
- Severity: Critical / High / Medium / Low
- Location (file + line if possible)
- Description of the vulnerability
- Recommended fix with code example

End with a summary rating and top-3 priority fixes.`;
  }
}

export { CodeSecurityPrompt };
