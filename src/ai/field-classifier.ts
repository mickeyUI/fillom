import { classifyFieldsDeterministic } from "../content/classifier";
import { openAIProvider } from "./openai-provider";
import type { AIProvider } from "./provider";
import type { ClassifiedField, DetectedField } from "../shared/types";

/**
 * Classifies detected form fields using deterministic rules first,
 * falling back to the LLM provider only for low-confidence/unknown fields when enabled.
 */
export async function classifyFieldsHybrid(
  fields: DetectedField[],
  options: { useAI?: boolean; provider?: AIProvider } = {}
): Promise<ClassifiedField[]> {
  const deterministic = classifyFieldsDeterministic(fields);
  if (!options.useAI) {
    return deterministic;
  }

  const ambiguousIds = new Set(
    deterministic
      .filter((c) => c.category === "unknown" || c.confidence < 0.6)
      .map((c) => c.fieldId)
  );

  if (ambiguousIds.size === 0) {
    return deterministic;
  }

  const ambiguousFields = fields.filter((f) => ambiguousIds.has(f.id));
  const provider = options.provider ?? openAIProvider;
  const aiResults = await provider.classifyFields(ambiguousFields);
  const aiMap = new Map(aiResults.map((r) => [r.fieldId, r]));

  return deterministic.map((item) => aiMap.get(item.fieldId) ?? item);
}
