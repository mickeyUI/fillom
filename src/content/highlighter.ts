import { getRegisteredElement } from "./extractor";

let activeHighlightedEl: HTMLElement | null = null;
let previousOutline = "";
let previousOutlineOffset = "";

/**
 * Highlights a detected webpage form element with a subtle indigo outline
 * and scrolls it into view, or clears any active highlight when fieldId is null.
 */
export function highlightFieldElement(fieldId: string | null): void {
  if (activeHighlightedEl) {
    activeHighlightedEl.style.outline = previousOutline;
    activeHighlightedEl.style.outlineOffset = previousOutlineOffset;
    activeHighlightedEl = null;
  }

  if (!fieldId) return;
  const el = getRegisteredElement(fieldId);
  if (!el) return;

  previousOutline = el.style.outline;
  previousOutlineOffset = el.style.outlineOffset;
  el.style.outline = "2px solid #4f46e5";
  el.style.outlineOffset = "2px";
  activeHighlightedEl = el;

  if (typeof el.scrollIntoView === "function") {
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

/**
 * Displays a small non-intrusive badge next to a file input that rejected
 * programmatic DataTransfer assignment, prompting manual upload.
 */
export function showManualUploadBadge(
  element: HTMLElement,
  fileName: string
): void {
  const existing = element.parentElement?.querySelector(
    "[data-fillom-upload-badge]"
  );
  if (existing) existing.remove();

  const badge = document.createElement("div");
  badge.setAttribute("data-fillom-upload-badge", "true");
  badge.textContent = `Fillom: Please upload "${fileName}" manually (click to dismiss)`;
  badge.style.cssText =
    "margin-top:4px;padding:4px 8px;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;border-radius:4px;font-size:12px;font-family:sans-serif;cursor:pointer;display:inline-block;z-index:9999;";

  const cleanup = () => badge.remove();
  badge.addEventListener("click", cleanup, { once: true });
  element.addEventListener("change", cleanup, { once: true });

  element.insertAdjacentElement("afterend", badge);
}
