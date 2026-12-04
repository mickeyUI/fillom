import { dispatchChangeEvents } from "./events";

/**
 * Selects matching option(s) on a native <select> or <select multiple> element,
 * preferring exact matches before partial or dial-code prefix matches.
 */
export function fillSelectElement(
  element: HTMLElement,
  value: string | string[]
): boolean {
  if (!(element instanceof HTMLSelectElement)) {
    return false;
  }

  const targets = (Array.isArray(value) ? value : [value])
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);

  if (targets.length === 0) return false;

  const options = Array.from(element.options);

  if (element.multiple) {
    let matchedCount = 0;
    for (const option of options) {
      const optVal = option.value.trim().toLowerCase();
      const optText = option.text.trim().toLowerCase();
      const isMatch = targets.some(
        (t) =>
          optVal === t ||
          optText === t ||
          optText.includes(t) ||
          (optText.length > 0 && t.includes(optText))
      );
      option.selected = isMatch;
      if (isMatch) matchedCount++;
    }
    if (matchedCount > 0) {
      dispatchChangeEvents(element);
      return true;
    }
    return false;
  }

  // Single select: check exact matches first, then partial/dial-code matches (longest dial code first)
  let bestOption: HTMLOptionElement | undefined = options.find((option) => {
    const optVal = option.value.trim().toLowerCase();
    const optText = option.text.trim().toLowerCase();
    return targets.some((t) => optVal === t || optText === t);
  });

  if (!bestOption) {
    let bestScore = -1;
    for (const option of options) {
      const optVal = option.value.trim().toLowerCase();
      const optText = option.text.trim().toLowerCase();
      for (const t of targets) {
        if (optVal.startsWith("+") && t.startsWith(optVal)) {
          if (optVal.length > bestScore) {
            bestScore = optVal.length;
            bestOption = option;
          }
        } else if (
          optText.includes(t) ||
          (optText.length > 0 && t.includes(optText))
        ) {
          const score = Math.min(t.length, optText.length);
          if (score > bestScore) {
            bestScore = score;
            bestOption = option;
          }
        }
      }
    }
  }

  if (bestOption) {
    bestOption.selected = true;
    element.value = bestOption.value;
    dispatchChangeEvents(element);
    return true;
  }
  return false;
}
