import { setNativeValue } from "./events";

/**
 * Opens a custom ARIA dropdown/combobox (such as React-Select, Workday, or Lever portals),
 * optionally filters via an inner input, and clicks the matching option.
 */
export async function fillCustomSelectElement(
  element: HTMLElement,
  value: string | string[]
): Promise<boolean> {
  const target = (Array.isArray(value) ? value[0] : value).trim();
  if (!target) return false;
  const targetLower = target.toLowerCase();

  element.focus();
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  element.click();

  const innerInput =
    element instanceof HTMLInputElement
      ? element
      : element.querySelector<HTMLInputElement>("input");
  if (innerInput) {
    setNativeValue(innerInput, target);
  }

  // Wait for portal/dropdown options to mount in document.body
  await new Promise((resolve) => setTimeout(resolve, 80));

  const optionCandidates = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="option"], [role="listbox"] li, [data-automation-id="promptOption"]'
    )
  );

  const exact = optionCandidates.find(
    (opt) => (opt.textContent ?? "").trim().toLowerCase() === targetLower
  );
  const partial = optionCandidates.find((opt) => {
    const txt = (opt.textContent ?? "").trim().toLowerCase();
    return txt.includes(targetLower) || targetLower.includes(txt);
  });

  const chosen = exact ?? partial;
  if (!chosen) return false;

  chosen.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  chosen.click();
  return true;
}
