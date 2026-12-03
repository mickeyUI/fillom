import { dispatchChangeEvents } from "./events";

/**
 * Selects matching option(s) on a native <select> or <select multiple> element.
 */
export function fillSelectElement(
  element: HTMLElement,
  value: string | string[]
): boolean {
  if (!(element instanceof HTMLSelectElement)) {
    return false;
  }

  const targets = (Array.isArray(value) ? value : [value]).map((v) =>
    v.trim().toLowerCase()
  );

  let matchedCount = 0;
  for (const option of Array.from(element.options)) {
    const optVal = option.value.trim().toLowerCase();
    const optText = option.text.trim().toLowerCase();
    const isMatch = targets.some(
      (t) =>
        t.length > 0 &&
        (optVal === t ||
          optText === t ||
          optText.includes(t) ||
          t.includes(optText))
    );

    if (element.multiple) {
      option.selected = isMatch;
      if (isMatch) matchedCount++;
    } else if (isMatch && matchedCount === 0) {
      option.selected = true;
      element.value = option.value;
      matchedCount++;
    }
  }

  if (matchedCount > 0) {
    dispatchChangeEvents(element);
    return true;
  }
  return false;
}
