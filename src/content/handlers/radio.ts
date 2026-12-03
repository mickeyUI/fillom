import { dispatchChangeEvents } from "./events";

/**
 * Selects the matching radio button in a radio group by option label or value.
 */
export function fillRadioElement(
  element: HTMLElement,
  value: string | string[]
): boolean {
  if (!(element instanceof HTMLInputElement) || element.type !== "radio") {
    return false;
  }

  const target = (Array.isArray(value) ? value[0] : value)
    .trim()
    .toLowerCase();
  if (!target) return false;

  const root = element.getRootNode() as Document | ShadowRoot;
  const radios = element.name
    ? Array.from(
        root.querySelectorAll<HTMLInputElement>(
          `input[type="radio"][name="${CSS.escape(element.name)}"]`
        )
      )
    : [element];

  for (const radio of radios) {
    const labelText =
      radio.closest("label")?.textContent?.trim().toLowerCase() ?? "";
    const radioVal = radio.value.trim().toLowerCase();
    if (
      radioVal === target ||
      labelText === target ||
      labelText.includes(target)
    ) {
      radio.checked = true;
      dispatchChangeEvents(radio);
      return true;
    }
  }

  return false;
}
