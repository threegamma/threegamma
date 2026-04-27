/**
 * Strip markdown code fences from JSON strings.
 *
 * LLMs often wrap JSON output in markdown code blocks like:
 * ```json
 * {"key": "value"}
 * ```
 *
 * This function removes those fences so the JSON can be parsed.
 *
 * @param text - Raw text that may contain JSON wrapped in code fences
 * @returns Clean JSON string ready for parsing
 *
 * @example
 * ```typescript
 * const raw = '```json\n{"score": 0.8}\n```';
 * const clean = stripJsonCodeFence(raw);
 * const parsed = JSON.parse(clean);
 * ```
 */
export function stripJsonCodeFence(text: string): string {
  const trimmed = text.trim();

  // Check if it starts with ``` and ends with ```
  if (trimmed.startsWith("```") && trimmed.endsWith("```")) {
    // Find end of first line (the opening fence)
    const firstNewline = trimmed.indexOf("\n");
    if (firstNewline === -1) {
      return trimmed;
    }

    // Find start of closing fence (last ```)
    const closingFenceStart = trimmed.lastIndexOf("```");
    if (closingFenceStart <= firstNewline) {
      return trimmed;
    }

    // Extract content between fences
    const content = trimmed.slice(firstNewline + 1, closingFenceStart);
    return content.trim();
  }

  return trimmed;
}
