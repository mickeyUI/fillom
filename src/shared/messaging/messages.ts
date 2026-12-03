import type {
  DetectedField,
  FieldMatch,
  FillResult,
} from "../types/form";

/**
 * Serialized file payload transferred from the popup/background to the content script
 * so file inputs can be populated via DataTransfer without IndexedDB access in the page.
 */
export interface SerializedFilePayload {
  documentId: string;
  name: string;
  mimeType: string;
  base64Data: string;
}

/**
 * Typed union of all messages passed between popup, service worker, and content scripts.
 */
export type ExtensionMessage =
  | { type: "ANALYSE_PAGE" }
  | {
      type: "PAGE_ANALYSIS_RESULT";
      fields: DetectedField[];
      url: string;
      pageTitle: string;
    }
  | {
      type: "FILL_FIELDS";
      matches: FieldMatch[];
      files?: Record<string, SerializedFilePayload>;
    }
  | { type: "FILL_RESULT"; result: FillResult }
  | { type: "HIGHLIGHT_FIELD"; fieldId: string | null }
  | { type: "PING" };

/**
 * Standard response envelope for chrome.runtime / chrome.tabs message handlers.
 */
export type ExtensionResponse<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Sends a typed message to the background service worker and unwraps the response.
 */
export async function sendRuntimeMessage<T = unknown>(
  message: ExtensionMessage
): Promise<ExtensionResponse<T>> {
  return chrome.runtime.sendMessage(message);
}

/**
 * Sends a typed message to the content script in a specific browser tab.
 */
export async function sendTabMessage<T = unknown>(
  tabId: number,
  message: ExtensionMessage
): Promise<ExtensionResponse<T>> {
  return chrome.tabs.sendMessage(tabId, message);
}
