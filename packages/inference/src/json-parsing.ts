/**
 * Utilities for parsing JSON from LLM responses.
 *
 * LLMs sometimes fail to respect structured output schemas, returning JSON wrapped
 * in markdown code blocks or with extra text. These utilities provide robust
 * extraction methods.
 */

/**
 * Extract JSON from LLM response text.
 *
 * Handles common LLM output patterns:
 * 1. JSON wrapped in markdown code blocks (```json ... ```)
 * 2. JSON object embedded in surrounding text
 * 3. Raw JSON string
 *
 * @param text - Raw LLM response text that may contain JSON
 * @returns Parsed JSON value
 * @throws Error if no valid JSON can be extracted
 *
 * @example
 * ```typescript
 * const response = '```json\n{"score": 0.8}\n```';
 * const parsed = extractJSON(response); // { score: 0.8 }
 * ```
 */
export function extractJSON(text: string): unknown {
  // Try markdown code block first
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    try {
      return JSON.parse(codeBlockMatch[1].trim());
    } catch {
      // Continue to other methods
    }
  }

  // Find first complete JSON object by matching braces
  let braceCount = 0;
  let startIndex = -1;

  for (let i = 0; i < text.length; i++) {
    if (text[i] === "{") {
      if (startIndex === -1) startIndex = i;
      braceCount++;
    } else if (text[i] === "}") {
      braceCount--;
      if (braceCount === 0 && startIndex !== -1) {
        return JSON.parse(text.slice(startIndex, i + 1));
      }
    }
  }

  return JSON.parse(text.trim());
}

/**
 * Infer a JSON schema from an example object for use with structured outputs.
 *
 * Recursively analyzes an object's structure to generate a schema compatible
 * with LLM structured output parameters (e.g., Gemini's responseSchema).
 *
 * @param example - An example object to infer schema from
 * @returns JSON schema object, or undefined if input is not a valid object
 *
 * @example
 * ```typescript
 * const example = { name: "John", age: 30, tags: ["a", "b"] };
 * const schema = inferSchemaFromExample(example);
 * // {
 * //   type: "object",
 * //   properties: {
 * //     name: { type: "string" },
 * //     age: { type: "number" },
 * //     tags: { type: "array", items: { type: "string" } }
 * //   },
 * //   required: ["name", "age", "tags"]
 * // }
 * ```
 */
export function inferSchemaFromExample(example: unknown): Record<string, unknown> | undefined {
  if (!example || typeof example !== "object" || Array.isArray(example)) {
    return undefined;
  }

  const obj = example as Record<string, unknown>;
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const [key, value] of Object.entries(obj)) {
    required.push(key);

    if (typeof value === "string") {
      properties[key] = { type: "string" };
    } else if (typeof value === "number") {
      properties[key] = { type: "number" };
    } else if (typeof value === "boolean") {
      properties[key] = { type: "boolean" };
    } else if (Array.isArray(value)) {
      if (value.length > 0 && typeof value[0] === "string") {
        properties[key] = { type: "array", items: { type: "string" } };
      } else if (value.length > 0 && typeof value[0] === "number") {
        properties[key] = { type: "array", items: { type: "number" } };
      } else {
        properties[key] = { type: "array" };
      }
    } else if (typeof value === "object" && value !== null) {
      const nestedSchema = inferSchemaFromExample(value);
      if (nestedSchema) {
        properties[key] = nestedSchema;
      } else {
        properties[key] = { type: "object" };
      }
    }
  }

  return {
    type: "object",
    properties,
    required,
  };
}
