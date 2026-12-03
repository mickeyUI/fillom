import { dispatchChangeEvents, setNativeValue } from "./events";

/**
 * Populates text inputs, textareas, and contenteditable/ARIA textboxes.
 * Joins array values with commas for comma-separated text fields.
 */
export function fillTextElement(
  element: HTMLElement,
  value: string | string[]
): boolean {
  const textValue = Array.isArray(value) ? value.join(", ") : value;

  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {
    element.focus();
    setNativeValue(element, textValue);
    return true;
  }

  if (
    element.isContentEditable ||
    element.getAttribute("contenteditable") === "true" ||
    element.getAttribute("role") === "textbox"
  ) {
    element.focus();
    element.textContent = textValue;
    dispatchChangeEvents(element);
    return true;
  }

  return false;
}
