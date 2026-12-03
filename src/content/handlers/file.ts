import type { SerializedFilePayload } from "../../shared/messaging/messages";

export interface FileFillOutcome {
  success: boolean;
  requiresManualFallback: boolean;
  error?: string;
}

/**
 * Decodes a base64 string into a Uint8Array for constructing a File object.
 */
function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Assigns a stored document to a compatible <input type="file"> using DataTransfer.
 * Returns a manual upload fallback signal if the website rejects programmatic assignment.
 */
export function fillFileElement(
  element: HTMLElement,
  payload?: SerializedFilePayload
): FileFillOutcome {
  if (!(element instanceof HTMLInputElement) || element.type !== "file") {
    return {
      success: false,
      requiresManualFallback: false,
      error: "Target element is not a file input.",
    };
  }

  if (!payload) {
    return {
      success: false,
      requiresManualFallback: true,
      error: "No stored document payload provided for this file field.",
    };
  }

  try {
    if (typeof DataTransfer === "undefined") {
      return {
        success: false,
        requiresManualFallback: true,
        error:
          "Programmatic file assignment is not supported here. Please upload manually.",
      };
    }

    const bytes = base64ToUint8Array(payload.base64Data);
    const file = new File([bytes.buffer as ArrayBuffer], payload.name, {
      type: payload.mimeType || "application/octet-stream",
    });

    const dt = new DataTransfer();
    dt.items.add(file);
    element.files = dt.files;

    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));

    const assigned = element.files && element.files.length > 0;
    if (!assigned) {
      return {
        success: false,
        requiresManualFallback: true,
        error: `Website rejected programmatic upload for "${payload.name}". Please upload manually.`,
      };
    }

    return {
      success: true,
      requiresManualFallback: false,
    };
  } catch (err: unknown) {
    return {
      success: false,
      requiresManualFallback: true,
      error:
        err instanceof Error
          ? `Manual upload required: ${err.message}`
          : "Manual upload required.",
    };
  }
}
