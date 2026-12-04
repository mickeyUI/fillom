import { dispatchChangeEvents } from "./events";

/**
 * Parses a boolean-like string or array into true/false.
 */
function parseBooleanTarget(targetValues: string[]): boolean {
  return (
    targetValues.includes("true") ||
    targetValues.includes("yes") ||
    targetValues.includes("1") ||
    targetValues.includes("checked") ||
    targetValues.includes("on")
  );
}

/**
 * Checks or unchecks a checkbox input, ARIA switch/checkbox, or named checkbox group.
 */
export function fillCheckboxElement(
  element: HTMLElement,
  value: string | string[]
): boolean {
  const targetValues = (Array.isArray(value) ? value : [value]).map((v) =>
    v.trim().toLowerCase()
  );

  const role = element.getAttribute("role");
  if (role === "switch" || role === "checkbox") {
    const desired = parseBooleanTarget(targetValues);
    const current = element.getAttribute("aria-checked") === "true";
    if (current !== desired) {
      element.click();
    }
    return true;
  }

  if (!(element instanceof HTMLInputElement) || element.type !== "checkbox") {
    return false;
  }

  // If part of a named checkbox group, match each sibling checkbox against targetValues
  if (element.name) {
    const root = element.getRootNode() as Document | ShadowRoot;
    const group = Array.from(
      root.querySelectorAll<HTMLInputElement>(
        `input[type="checkbox"][name="${CSS.escape(element.name)}"]`
      )
    );
    if (group.length > 1) {
      let matchedAny = false;
      for (const box of group) {
        const assocLabel = box.id
          ? root
              .querySelector(`label[for="${CSS.escape(box.id)}"]`)
              ?.textContent?.trim()
              .toLowerCase()
          : undefined;
        const boxLabel =
          box.closest("label")?.textContent?.trim().toLowerCase() ??
          assocLabel ??
          "";
        const boxVal = box.value.trim().toLowerCase();
        const shouldCheck = targetValues.some(
          (t) => t === boxVal || boxLabel.includes(t)
        );
        if (box.checked !== shouldCheck) {
          box.checked = shouldCheck;
          dispatchChangeEvents(box);
        }
        if (shouldCheck) matchedAny = true;
      }
      return matchedAny;
    }
  }

  const desired =
    targetValues.includes("true") ||
    targetValues.includes("yes") ||
    targetValues.includes("1") ||
    targetValues.includes("checked");

  if (element.checked !== desired) {
    element.checked = desired;
    dispatchChangeEvents(element);
  }
  return true;
}
