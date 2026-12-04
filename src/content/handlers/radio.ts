import { dispatchChangeEvents } from "./events";

/**
 * Resolves the human-readable label text for a radio button from a wrapping
 * <label> or an associated <label for="..."> element.
 */
function getRadioLabelText(
  radio: HTMLInputElement,
  root: Document | ShadowRoot
): string {
  const wrapping = radio.closest("label")?.textContent?.trim();
  if (wrapping) return wrapping.toLowerCase();
  if (radio.id) {
    const assoc = root
      .querySelector(`label[for="${CSS.escape(radio.id)}"]`)
      ?.textContent?.trim();
    if (assoc) return assoc.toLowerCase();
  }
  return "";
}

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
    const labelText = getRadioLabelText(radio, root);
    const radioVal = radio.value.trim().toLowerCase();
    if (
      radioVal === target ||
      labelText === target ||
      labelText.includes(target)
    ) {
      if (!radio.checked) {
        radio.click();
      }
      radio.checked = true;
      dispatchChangeEvents(radio);
      return true;
    }
  }

  return false;
}
