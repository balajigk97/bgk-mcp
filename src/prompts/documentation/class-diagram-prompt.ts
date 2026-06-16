import { Prompt, CatchErrors } from "../../core/index.js";
import type { PromptHandler } from "../../core/prompts.js";

/**
 * Class diagram generation prompt
 */
@Prompt({
  id: "class-diagram",
  name: "Generate Class Diagram",
  description: "Generate a Mermaid class diagram from source code",
  category: "documentation",
  arguments: [
    { name: "file_path", description: "Path to file(s) or directory to diagram", required: true },
    { name: "detail_level", description: "Level of detail: minimal, standard, detailed", required: false },
  ],
})
class ClassDiagramPrompt implements PromptHandler {
  @CatchErrors()
  async load(args: Record<string, string>): Promise<string> {
    const detail = args.detail_level || "standard";
    return `You are a software documentation expert specializing in UML diagrams.

Analyze the code at: ${args.file_path}
Detail level: ${detail}

Generate a Mermaid class diagram that includes:
- All classes, interfaces, and types
- Properties with types and visibility (+public, -private, #protected)
- Methods with parameters and return types
- Relationships: inheritance, composition, aggregation, dependency
- Generics and type parameters where applicable

Output format:
\`\`\`mermaid
classDiagram
  ... your diagram here ...
\`\`\`

Follow-up with a brief description of the key design patterns observed.`;
  }
}

export { ClassDiagramPrompt };
