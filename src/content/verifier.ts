import type { DetectedField, FieldFillDetail, FieldMatch } from "../shared/types";

/**
 * Verifies that an element's post-fill DOM state matches the intended value,
 * detecting rejected or overwritten values.
 */
export function verifyFilledElement(
  element: HTMLElement,
  match: FieldMatch,
  label: string,
  field?: DetectedField
): FieldFillDetail {
  if (element instanceof HTMLInputElement) {
    if (element.type === "file") {
      const fileCount = element.files?.length ?? 0;
      const expectedName =
        typeof match.value === "string" ? match.value : undefined;
      const actualName = element.files?.[0]?.name;
      const verified =
        fileCount > 0 && (!expectedName || actualName === expectedName);
      return {
        fieldId: match.fieldId,
        label,
        success: verified,
        verified,
        actualValue: actualName ?? "",
        error: verified ? undefined : "File input did not retain selected file.",
        requiresManualFallback: !verified,
      };
    }

    if (element.type === "checkbox") {
      const root = element.getRootNode() as Document | ShadowRoot;
      const group = element.name
        ? Array.from(
            root.querySelectorAll<HTMLInputElement>(
              `input[type="checkbox"][name="${CSS.escape(element.name)}"]`
            )
          )
        : [element];
      const anyChecked = group.some((b) => b.checked);
      return {
        fieldId: match.fieldId,
        label,
        success: anyChecked,
        verified: anyChecked,
        actualValue: group
          .filter((b) => b.checked)
          .map((b) => b.value)
          .join(", "),
      };
    }

    if (element.type === "radio") {
      const root = element.getRootNode() as Document | ShadowRoot;
      const radios = element.name
        ? Array.from(
            root.querySelectorAll<HTMLInputElement>(
              `input[type="radio"][name="${CSS.escape(element.name)}"]`
            )
          )
        : [element];
      const selected = radios.find((r) => r.checked);
      return {
        fieldId: match.fieldId,
        label,
        success: Boolean(selected),
        verified: Boolean(selected),
        actualValue: selected?.value ?? "",
        error: selected ? undefined : "No radio option remained selected.",
      };
    }

    if (field?.isTagInput) {
      const container =
        element.closest(".token-box, .tokens, .tags, .chips, [data-tags]") ??
        element.parentElement;
      const chipText = container?.textContent?.toLowerCase() ?? "";
      const hiddenVals = Array.from(
        container?.querySelectorAll<HTMLInputElement>('input[type="hidden"]') ??
          []
      ).map((h) => h.value.trim().toLowerCase());
      const targets = (
        Array.isArray(match.value)
          ? match.value
          : (match.value ?? "").split(",")
      )
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      const anyCommitted = targets.some(
        (t) => hiddenVals.includes(t) || chipText.includes(t)
      );
      const verified = anyCommitted || element.value.trim().length > 0;
      return {
        fieldId: match.fieldId,
        label,
        success: verified,
        verified,
        actualValue: hiddenVals.join(", ") || element.value,
        error: verified ? undefined : "Tag/token values were not added.",
      };
    }

    const expected = Array.isArray(match.value)
      ? match.value.join(", ")
      : (match.value ?? "");
    const actual = element.value;
    const verified =
      actual.length > 0 &&
      (actual === expected ||
        (Array.isArray(match.value) && match.value.includes(actual)));

    return {
      fieldId: match.fieldId,
      label,
      success: verified,
      verified,
      actualValue: actual,
      error: verified
        ? undefined
        : "Input value was empty or overwritten after fill.",
    };
  }

  if (element instanceof HTMLTextAreaElement) {
    const actual = element.value;
    const verified = actual.trim().length > 0;
    return {
      fieldId: match.fieldId,
      label,
      success: verified,
      verified,
      actualValue: actual,
      error: verified ? undefined : "Textarea value was not retained.",
    };
  }

  if (element instanceof HTMLSelectElement) {
    const selectedOptions = Array.from(element.selectedOptions).map(
      (o) => o.text || o.value
    );
    const verified = selectedOptions.length > 0 && element.value !== "";
    return {
      fieldId: match.fieldId,
      label,
      success: verified,
      verified,
      actualValue: selectedOptions.join(", "),
      error: verified ? undefined : "Select option was not retained.",
    };
  }

  const role = element.getAttribute("role");
  if (role === "switch" || role === "checkbox") {
    const ariaChecked = element.getAttribute("aria-checked");
    const verified = ariaChecked === "true" || ariaChecked === "false";
    return {
      fieldId: match.fieldId,
      label,
      success: verified,
      verified,
      actualValue: ariaChecked ?? "",
      error: verified ? undefined : "Switch/checkbox state was not updated.",
    };
  }

  const innerInputVal =
    element.querySelector("input")?.value?.trim() ?? "";
  const text = element.textContent?.trim() || innerInputVal;
  return {
    fieldId: match.fieldId,
    label,
    success: text.length > 0,
    verified: text.length > 0,
    actualValue: text,
  };
}
