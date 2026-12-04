/**
 * Sets an input or textarea value using the native prototype setter so React-controlled
 * components detect the change, then dispatches input, change, and optional blur events.
 */
export function setNativeValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
  dispatchBlur = true
): void {
  const proto =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  if (descriptor?.set) {
    descriptor.set.call(element, value);
  } else {
    element.value = value;
  }

  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  if (dispatchBlur) {
    element.dispatchEvent(new Event("blur", { bubbles: true }));
  }
}

/**
 * Dispatches standard focus/input/change events on a custom or native form element.
 */
export function dispatchChangeEvents(element: HTMLElement): void {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}
