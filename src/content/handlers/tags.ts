import { setNativeValue } from "./events";

/**
 * Enters each tag value one-by-one into a tag/token input, yielding briefly so
 * React state updates flush before dispatching Enter to commit each chip.
 */
export async function fillTagElement(
  element: HTMLElement,
  value: string | string[]
): Promise<boolean> {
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
    setNativeValue(element, tag, false);
    await new Promise((resolve) => setTimeout(resolve, 15));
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
    await new Promise((resolve) => setTimeout(resolve, 15));
  }
  return true;
}
