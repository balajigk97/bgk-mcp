/**
 * Prompt loader: imports all prompt modules to trigger @Prompt decorator registration.
 */

// Analysis prompts
import "./prompts/analysis/code-security-prompt.js";
import "./prompts/analysis/code-performance-prompt.js";
import "./prompts/analysis/code-smell-prompt.js";

// Documentation prompts
import "./prompts/documentation/class-diagram-prompt.js";
import "./prompts/documentation/flowchart-prompt.js";

// Testing prompts
import "./prompts/testing/test-plan-prompt.js";
