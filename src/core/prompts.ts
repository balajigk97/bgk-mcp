import { z } from "zod";

/** Prompt argument definition */
export interface PromptArgument {
  name: string;
  description: string;
  required?: boolean;
}

/** Prompt configuration */
export interface PromptConfig {
  id: string;
  name: string;
  description: string;
  category: string;
  arguments: PromptArgument[];
}

/** Prompt handler interface */
export interface PromptHandler {
  load(args: Record<string, string>): Promise<string>;
}

export type PromptConstructor = new () => PromptHandler;

/** Global prompt registry */
export const promptRegistry = new Map<string, { config: PromptConfig; handlerClass: PromptConstructor }>();

/**
 * @Prompt class decorator - registers a prompt in the global registry
 */
export function Prompt(config: PromptConfig) {
  return function (target: PromptConstructor) {
    promptRegistry.set(config.id, { config, handlerClass: target });
  };
}
