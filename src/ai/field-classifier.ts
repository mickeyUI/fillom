import { classifyFieldsDeterministic } from "../content/classifier";
import { groqProvider } from "./groq-provider";
import type { AIProvider } from "./provider";
import type { ClassifiedField, DetectedField } from "../shared/types";

const NON_TEXT_INPUT_TYPES = new Set([
  "radio",
  "select-one",
  "select-multiple",
  "switch",
  "checkbox",
  "date",
  "month",
  "time",
  "datetime-local",
  "number",
]);

/**
 * Classifies detected form fields using deterministic rules first,
 * falling back to the LLM provider only for low-confidence/unknown fields when enabled.
 * Never classifies discrete choice or toggle controls as open-ended application questions.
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

  const fieldMap = new Map(fields.map((f) => [f.id, f]));
  const ambiguousFields = fields.filter((f) => ambiguousIds.has(f.id));
  const provider = options.provider ?? groqProvider;
  const aiResults = await provider.classifyFields(ambiguousFields);
  const aiMap = new Map(aiResults.map((r) => [r.fieldId, r]));

  return deterministic.map((item) => {
    const aiResult = aiMap.get(item.fieldId);
    if (!aiResult) return item;
    const field = fieldMap.get(item.fieldId);
    const isDiscreteControl =
      field &&
      (NON_TEXT_INPUT_TYPES.has(field.inputType) || field.tagName === "select");
    if (isDiscreteControl && aiResult.category === "application_question") {
      return item;
    }
    return aiResult;
  });
}
