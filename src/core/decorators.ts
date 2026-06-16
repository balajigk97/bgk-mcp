import type { ToolResult } from "../types/index.js";

/**
 * Decorator that wraps tool execute methods with error handling
 */
export function CatchErrors() {
  return function (
    _target: unknown,
    _propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: unknown[]): Promise<ToolResult> {
      try {
        return await originalMethod.apply(this, args);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text", text: `Error: ${message}` }],
          isError: true,
        };
      }
    };

    return descriptor;
  };
}
