import { setNativeValue } from "./events";

/**
 * Enters each tag value into a tag-based input and dispatches an Enter key event.
 */
export function fillTagElement(
  element: HTMLElement,
  value: string | string[]
): boolean {
  if (!(element instanceof HTMLInputElement)) {
    return false;
  }

  const tags = (
    Array.isArray(value)
      ? value
      : value
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
  ).filter(Boolean);

  if (tags.length === 0) return false;

  element.focus();
  for (const tag of tags) {
    setNativeValue(element, tag);
    element.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        code: "Enter",
        keyCode: 13,
        which: 13,
        bubbles: true,
      })
    );
    element.dispatchEvent(
      new KeyboardEvent("keyup", {
        key: "Enter",
        code: "Enter",
        keyCode: 13,
        which: 13,
        bubbles: true,
      })
    );
  }
  return true;
}
