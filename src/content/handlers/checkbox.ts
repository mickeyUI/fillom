import { dispatchChangeEvents } from "./events";

/**
 * Checks or unchecks a checkbox input, or matches multiple checkboxes sharing the same name.
 */
export function fillCheckboxElement(
  element: HTMLElement,
  value: string | string[]
): boolean {
  if (!(element instanceof HTMLInputElement) || element.type !== "checkbox") {
    return false;
  }

  const targetValues = (Array.isArray(value) ? value : [value]).map((v) =>
    v.trim().toLowerCase()
  );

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
        const boxLabel =
          box.closest("label")?.textContent?.trim().toLowerCase() ?? "";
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
