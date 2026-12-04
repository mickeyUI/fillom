import { getRegisteredElement } from "./extractor";
import { fillTextElement } from "./handlers/text";
import { fillCheckboxElement } from "./handlers/checkbox";
import { fillRadioElement } from "./handlers/radio";
import { fillSelectElement } from "./handlers/select";
import { fillTagElement } from "./handlers/tags";
import { fillAutocompleteElement } from "./handlers/autocomplete";
import { fillCustomSelectElement } from "./handlers/custom-select";
import { fillFileElement } from "./handlers/file";
import { showManualUploadBadge } from "./highlighter";
import { verifyFilledElement } from "./verifier";
import type {
  DetectedField,
  FieldFillDetail,
  FieldMatch,
  FillResult,
} from "../shared/types";
import type { SerializedFilePayload } from "../shared/messaging/messages";

/**
 * Executes approved FieldMatch entries against the active webpage DOM,
 * verifies each filled element, and returns success/failure counts.
 */
export async function autofillFields(
  matches: FieldMatch[],
  detectedFields: DetectedField[],
  files: Record<string, SerializedFilePayload> = {}
): Promise<FillResult> {
  const fieldMap = new Map(detectedFields.map((f) => [f.id, f]));
  const details: FieldFillDetail[] = [];

  for (const match of matches) {
    if (!match.approved) continue;
    if (match.value === null && !match.documentId) continue;

    const field = fieldMap.get(match.fieldId);
    const element = getRegisteredElement(match.fieldId);
    const label = field?.label ?? match.fieldId;

    if (!element) {
      details.push({
        fieldId: match.fieldId,
        label,
        success: false,
        verified: false,
        error: "Form element is no longer present in the DOM.",
      });
      continue;
    }

    if (field?.inputType === "file") {
      const payload = match.documentId ? files[match.documentId] : undefined;
      const outcome = fillFileElement(element, payload);
      if (!outcome.success) {
        if (outcome.requiresManualFallback) {
          const fileName =
            typeof match.value === "string" && match.value
              ? match.value
              : "selected file";
          showManualUploadBadge(element, fileName);
        }
        details.push({
          fieldId: match.fieldId,
          label,
          success: false,
          verified: false,
          error: outcome.error,
          requiresManualFallback: outcome.requiresManualFallback,
        });
        continue;
      }
      details.push(verifyFilledElement(element, match, label, field));
      continue;
    }

    let filled = false;
    if (field?.inputType === "checkbox" || field?.inputType === "switch") {
      filled = fillCheckboxElement(element, match.value ?? "");
    } else if (field?.inputType === "radio") {
      filled = fillRadioElement(element, match.value ?? "");
    } else if (field?.tagName === "select") {
      filled = fillSelectElement(element, match.value ?? "");
    } else if (field?.inputType === "custom-select") {
      filled = await fillCustomSelectElement(element, match.value ?? "");
    } else if (field?.isTagInput) {
      filled = await fillTagElement(element, match.value ?? "");
    } else if (field?.isAutocomplete) {
      filled = await fillAutocompleteElement(element, match.value ?? "");
    } else {
      filled = fillTextElement(element, match.value ?? "");
    }

    if (!filled) {
      details.push({
        fieldId: match.fieldId,
        label,
        success: false,
        verified: false,
        error: "Could not apply value to this form element.",
      });
      continue;
    }

    details.push(verifyFilledElement(element, match, label, field));
  }

  const success = details.filter((d) => d.success && d.verified).length;
  const failed = details.length - success;

  return { success, failed, details };
}
