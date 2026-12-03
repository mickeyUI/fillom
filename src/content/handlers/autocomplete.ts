import { dispatchChangeEvents, setNativeValue } from "./events";

/**
 * Types a value into an autocomplete/combobox field and clicks a matching suggestion
 * option if one appears in the DOM.
 */
export async function fillAutocompleteElement(
  element: HTMLElement,
  value: string | string[]
): Promise<boolean> {
  const text = (Array.isArray(value) ? value[0] : value).trim();
  if (!text) return false;

  element.focus();
  if (element instanceof HTMLInputElement) {
    setNativeValue(element, text);
  } else {
    element.textContent = text;
    dispatchChangeEvents(element);
  }

  // Allow any synchronous/microtask suggestion dropdown to render
  await new Promise((resolve) => setTimeout(resolve, 60));

  const targetLower = text.toLowerCase();
  const options = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="option"], [role="listbox"] li, .autocomplete-item'
    )
  );
  const matchingOption = options.find((opt) =>
    (opt.textContent ?? "").trim().toLowerCase().includes(targetLower)
  );

  if (matchingOption) {
    matchingOption.click();
    return true;
  }

  return true;
}
