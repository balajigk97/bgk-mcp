import { z } from "zod";

/**
 * Convert a Zod schema to JSON Schema for MCP tool registration
 */
export function zodToJsonSchema(schema: z.ZodType<unknown>): Record<string, unknown> {
  if (schema instanceof z.ZodObject) {
    const shape = schema.shape;
    const properties: Record<string, unknown> = {};
    const required: string[] = [];

    for (const [key, value] of Object.entries(shape)) {
      const zodField = value as z.ZodType<unknown>;
      properties[key] = zodFieldToJsonSchema(zodField);

      if (!(zodField instanceof z.ZodOptional)) {
        required.push(key);
      }
    }

    return {
      type: "object",
      properties,
      ...(required.length > 0 ? { required } : {}),
    };
  }

  return { type: "object", properties: {} };
}

function zodFieldToJsonSchema(field: z.ZodType<unknown>): Record<string, unknown> {
  if (field instanceof z.ZodString) {
    const schema: Record<string, unknown> = { type: "string" };
    if (field.description) schema.description = field.description;
    return schema;
  }

  if (field instanceof z.ZodNumber) {
    const schema: Record<string, unknown> = { type: "number" };
    if (field.description) schema.description = field.description;
    return schema;
  }

  if (field instanceof z.ZodBoolean) {
    const schema: Record<string, unknown> = { type: "boolean" };
    if (field.description) schema.description = field.description;
    return schema;
  }

  if (field instanceof z.ZodArray) {
    return {
      type: "array",
      items: zodFieldToJsonSchema(field.element),
      ...(field.description ? { description: field.description } : {}),
    };
  }

  if (field instanceof z.ZodEnum) {
    return {
      type: "string",
      enum: field.options,
      ...(field.description ? { description: field.description } : {}),
    };
  }

  if (field instanceof z.ZodOptional) {
    return zodFieldToJsonSchema(field.unwrap());
  }

  if (field instanceof z.ZodDefault) {
    const inner = zodFieldToJsonSchema(field.removeDefault());
    return { ...inner, default: field._def.defaultValue() };
  }

  if (field instanceof z.ZodObject) {
    return zodToJsonSchema(field);
  }

  return { type: "string" };
}
