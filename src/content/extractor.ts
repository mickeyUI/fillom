import type { DetectedField } from "../shared/types";

const IGNORED_INPUT_TYPES = new Set([
  "hidden",
  "submit",
  "button",
  "reset",
  "image",
  "password",
]);

/**
 * In-memory registry mapping extracted field IDs to their live DOM elements
 * so analysis never mutates the webpage DOM.
 */
const elementRegistry = new Map<string, HTMLElement>();

/**
 * Looks up a previously extracted DOM element by its assigned field ID.
 */
export function getRegisteredElement(fieldId: string): HTMLElement | undefined {
  return elementRegistry.get(fieldId);
}

/**
 * Checks whether an element is visible enough to be considered an active form control.
 */
function isElementVisible(el: HTMLElement): boolean {
  if (el.hasAttribute("hidden")) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return false;
  return true;
}

/**
 * Collects elements matching a selector across the document and any open Shadow DOMs.
 */
function queryAllWithShadow(
  root: Document | ShadowRoot | Element,
  selector: string
): HTMLElement[] {
  const results: HTMLElement[] = [];
  root.querySelectorAll(selector).forEach((el) => {
    if (el instanceof HTMLElement) results.push(el);
  });

  root.querySelectorAll("*").forEach((el) => {
    if (el.shadowRoot) {
      results.push(...queryAllWithShadow(el.shadowRoot, selector));
    }
  });

  return results;
}

/**
 * Extracts visible label text from a <label> element while excluding any nested
 * form controls (such as <select> options, <input>, <textarea>, or <datalist>).
 */
function extractCleanLabelText(labelEl: Element): string {
  const strongText = labelEl.querySelector("strong")?.textContent?.trim();
  if (strongText) return strongText;

  const clone = labelEl.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll("select, input, textarea, button, datalist, small")
    .forEach((node) => node.remove());
  return clone.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

/**
 * Resolves the human-readable label for a form control using associated <label>,
 * ARIA attributes, fieldset legends, or nearby text.
 */
function resolveLabel(el: HTMLElement): string {
  const ariaLabel = el.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;

  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
      .filter(Boolean)
      .join(" ");
    if (text) return text;
  }

  const id = el.getAttribute("id");
  if (id) {
    const root = el.getRootNode() as Document | ShadowRoot;
    const labelEl = root.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (labelEl) {
      const labelText = extractCleanLabelText(labelEl);
      if (labelText) return labelText;
    }
  }

  const wrappingLabel = el.closest("label");
  if (wrappingLabel) {
    const labelText = extractCleanLabelText(wrappingLabel);
    if (labelText) return labelText;
  }

  const prev = el.previousElementSibling;
  if (
    prev &&
    ["LABEL", "SPAN", "P", "DIV", "H3", "H4"].includes(prev.tagName)
  ) {
    const prevText = prev.textContent?.trim();
    if (prevText && prevText.length < 160) return prevText;
  }

  const tokenBoxLabel = el
    .closest(".token-box, .tokens, .tags, [data-tags]")
    ?.querySelector(".token-label, label")
    ?.textContent?.trim();
  if (tokenBoxLabel && tokenBoxLabel.length < 160) return tokenBoxLabel;

  const container = el.closest("div, li, td, section, fieldset");
  if (container) {
    const labelInside = container.querySelector("label, legend");
    const text = labelInside?.textContent?.trim();
    if (text && text.length < 160) return text;
  }

  return (
    el.getAttribute("placeholder")?.trim() ||
    el.getAttribute("name")?.trim() ||
    el.getAttribute("id")?.trim() ||
    "Unlabeled field"
  );
}

/**
 * Extracts nearby form/fieldset/section/radiogroup heading context for better classification.
 */
function resolveContext(el: HTMLElement): string | undefined {
  const parts: string[] = [];
  const radioGroupLabel = el
    .closest('[role="radiogroup"]')
    ?.getAttribute("aria-label")
    ?.trim();
  if (radioGroupLabel) parts.push(radioGroupLabel);

  const sectionHeading = el
    .closest("section")
    ?.querySelector("h2, h3, h4")
    ?.textContent?.trim();
  if (sectionHeading && !parts.includes(sectionHeading)) {
    parts.push(sectionHeading);
  }

  const fieldset = el.closest("fieldset");
  const legend = fieldset?.querySelector("legend")?.textContent?.trim();
  if (legend && !parts.includes(legend)) parts.push(legend);

  const form = el.closest("form");
  const heading = form?.querySelector("h1, h2, h3")?.textContent?.trim();
  if (heading && !parts.includes(heading)) parts.push(heading);

  return parts.length > 0 ? parts.join(" · ") : undefined;
}

/**
 * Detects whether an input behaves as a tag/token-based, autocomplete, or comma-separated input.
 */
function detectInputHints(el: HTMLElement, label: string): {
  isTagInput: boolean;
  isAutocomplete: boolean;
  isCommaSeparated: boolean;
} {
  const placeholder = (el.getAttribute("placeholder") ?? "").toLowerCase();
  const className = (el.className?.toString() ?? "").toLowerCase();
  const id = (el.getAttribute("id") ?? "").toLowerCase();
  const name = (el.getAttribute("name") ?? "").toLowerCase();
  const role = (el.getAttribute("role") ?? "").toLowerCase();
  const ariaAuto = el.getAttribute("aria-autocomplete");
  const combined = `${label.toLowerCase()} ${placeholder} ${className} ${id} ${name}`;

  const isTagInput =
    combined.includes("tag") ||
    combined.includes("token") ||
    combined.includes("chip") ||
    combined.includes("press enter") ||
    el.hasAttribute("data-tags") ||
    el.closest(".token-box, .tokens, .tags, .tag-input, .chips, [data-tags]") !==
      null;

  const isCommaSeparated =
    combined.includes("comma-separated") ||
    combined.includes("comma separated");

  const isAutocomplete =
    Boolean(ariaAuto) ||
    role === "combobox" ||
    el.hasAttribute("list");

  return { isTagInput, isAutocomplete, isCommaSeparated };
}

/**
 * Resolves the group question/title label for a radio button group by checking
 * ARIA radiogroup attributes, headings/legends, or a non-option <label> in its container.
 */
function resolveRadioGroupLabel(
  input: HTMLInputElement,
  groupRadios: HTMLInputElement[]
): string | undefined {
  const radioGroup = input.closest('[role="radiogroup"]');
  const ariaLabel = radioGroup?.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;

  const labelledBy = radioGroup?.getAttribute("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
      .filter(Boolean)
      .join(" ");
    if (text) return text;
  }

  const container = input.closest(
    "fieldset, section, [data-field-path], [data-field-entry-id]"
  );
  if (container) {
    const heading = container
      .querySelector("h2, h3, h4, legend")
      ?.textContent?.trim();
    if (heading) return heading;

    const radioIds = new Set(groupRadios.map((r) => r.id).filter(Boolean));
    const titleLabel = Array.from(container.querySelectorAll("label")).find(
      (lbl) => {
        const forId = lbl.getAttribute("for");
        if (forId && radioIds.has(forId)) return false;
        if (lbl.querySelector('input[type="radio"]')) return false;
        return Boolean(lbl.textContent?.trim());
      }
    );
    const titleText = titleLabel?.textContent?.trim();
    if (titleText) return titleText;
  }

  return undefined;
}

/**
 * Inspects the active webpage DOM (including open Shadow DOMs) without modifying it
 * and returns serializable DetectedField descriptors.
 */
export function extractFormFields(
  root: Document | Element = document
): DetectedField[] {
  elementRegistry.clear();
  const fields: DetectedField[] = [];
  let counter = 1;

  const selector = [
    "input",
    "textarea",
    "select",
    '[contenteditable="true"]',
    '[role="textbox"]',
    '[role="combobox"]',
    '[role="switch"]',
    '[role="checkbox"]',
    '[aria-haspopup="listbox"]',
  ].join(",");

  const elements = queryAllWithShadow(root, selector);
  const processedRadios = new Set<string>();

  for (const el of elements) {
    if (!isElementVisible(el)) continue;
    if ((el as HTMLInputElement).disabled) continue;

    const tagName = el.tagName.toLowerCase();

    if (tagName === "input") {
      const input = el as HTMLInputElement;
      const inputType = (input.type || "text").toLowerCase();
      if (IGNORED_INPUT_TYPES.has(inputType)) continue;

      if (inputType === "radio") {
        const groupKey = input.name || input.id || `radio_${counter}`;
        if (processedRadios.has(groupKey)) continue;
        processedRadios.add(groupKey);

        const groupRadios = elements.filter(
          (cand): cand is HTMLInputElement =>
            cand instanceof HTMLInputElement &&
            cand.type.toLowerCase() === "radio" &&
            (cand.name || cand.id) === groupKey
        );

        const options = groupRadios.map((r) => resolveLabel(r));
        const radioGroupLabel = resolveRadioGroupLabel(input, groupRadios);
        const fieldId = `field_${counter++}`;
        elementRegistry.set(fieldId, input);

        fields.push({
          id: fieldId,
          tagName: "input",
          inputType: "radio",
          label:
            radioGroupLabel ||
            resolveContext(input) ||
            input.name ||
            options[0] ||
            "Radio group",
          name: input.name || undefined,
          required: groupRadios.some((r) => r.required),
          options,
          context: resolveContext(input),
        });
        continue;
      }

      const label = resolveLabel(input);
      const hints = detectInputHints(input, label);
      const listId = input.getAttribute("list");
      let datalistOptions: string[] | undefined;
      if (listId) {
        const rootNode = input.getRootNode() as Document | ShadowRoot;
        const datalist =
          "getElementById" in rootNode
            ? rootNode.getElementById(listId)
            : document.getElementById(listId);
        if (datalist) {
          const parsed = Array.from(datalist.querySelectorAll("option"))
            .map((o) => o.value.trim() || o.textContent?.trim() || "")
            .filter(Boolean);
          if (parsed.length > 0) datalistOptions = parsed;
        }
      }
      const fieldId = `field_${counter++}`;
      elementRegistry.set(fieldId, input);

      fields.push({
        id: fieldId,
        tagName: "input",
        inputType,
        label,
        placeholder: input.placeholder || undefined,
        name: input.name || undefined,
        required: input.required || input.getAttribute("aria-required") === "true",
        options: datalistOptions,
        context: resolveContext(input),
        maxLength: input.maxLength > 0 ? input.maxLength : undefined,
        ...hints,
      });
      continue;
    }

    if (tagName === "textarea") {
      const textarea = el as HTMLTextAreaElement;
      const label = resolveLabel(textarea);
      const fieldId = `field_${counter++}`;
      elementRegistry.set(fieldId, textarea);

      fields.push({
        id: fieldId,
        tagName: "textarea",
        inputType: "textarea",
        label,
        placeholder: textarea.placeholder || undefined,
        name: textarea.name || undefined,
        required:
          textarea.required ||
          textarea.getAttribute("aria-required") === "true",
        context: resolveContext(textarea),
        maxLength: textarea.maxLength > 0 ? textarea.maxLength : undefined,
      });
      continue;
    }

    if (tagName === "select") {
      const select = el as HTMLSelectElement;
      const label = resolveLabel(select);
      const options = Array.from(select.options)
        .map((o) => o.text.trim() || o.value.trim())
        .filter(Boolean);
      const fieldId = `field_${counter++}`;
      elementRegistry.set(fieldId, select);

      fields.push({
        id: fieldId,
        tagName: "select",
        inputType: select.multiple ? "select-multiple" : "select-one",
        label,
        name: select.name || undefined,
        required:
          select.required || select.getAttribute("aria-required") === "true",
        options,
        context: resolveContext(select),
      });
      continue;
    }

    // Custom contenteditable / ARIA textbox / combobox / custom dropdown
    const label = resolveLabel(el);
    const hints = detectInputHints(el, label);
    const fieldId = `field_${counter++}`;
    elementRegistry.set(fieldId, el);

    const role = el.getAttribute("role");
    const hasListbox = el.getAttribute("aria-haspopup") === "listbox";
    const resolvedType =
      role === "combobox" || hasListbox
        ? "custom-select"
        : role === "switch" || role === "checkbox"
          ? role
          : role || "custom";

    fields.push({
      id: fieldId,
      tagName,
      inputType: resolvedType,
      label,
      placeholder: el.getAttribute("placeholder") || undefined,
      name: el.getAttribute("name") || undefined,
      required: el.getAttribute("aria-required") === "true",
      context: resolveContext(el),
      ...hints,
    });
  }

  return fields;
}
