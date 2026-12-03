import type {
  ExtensionMessage,
  ExtensionResponse,
} from "../shared/messaging/messages";
import type { DetectedField } from "../shared/types";
import { extractFormFields } from "./extractor";
import { autofillFields } from "./autofill";
import { highlightFieldElement } from "./highlighter";

let lastDetectedFields: DetectedField[] = [];

/**
 * Handles incoming extension messages inside the webpage content script.
 * Returns a Promise-backed response asynchronously.
 */
async function handleContentMessage(
  message: ExtensionMessage
): Promise<ExtensionResponse<unknown>> {
  if (message.type === "PING") {
    return { ok: true, data: "content-ready" };
  }

  if (message.type === "ANALYSE_PAGE") {
    lastDetectedFields = extractFormFields(document);
    return {
      ok: true,
      data: {
        fields: lastDetectedFields,
        url: window.location.href,
        pageTitle: document.title,
      },
    };
  }

  if (message.type === "FILL_FIELDS") {
    if (lastDetectedFields.length === 0) {
      lastDetectedFields = extractFormFields(document);
    }
    const result = await autofillFields(
      message.matches,
      lastDetectedFields,
      message.files
    );
    return {
      ok: true,
      data: result,
    };
  }

  if (message.type === "HIGHLIGHT_FIELD") {
    highlightFieldElement(message.fieldId);
    return { ok: true, data: null };
  }

  return { ok: false, error: `Unknown message type: ${message.type}` };
}

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: ExtensionResponse<unknown>) => void
  ) => {
    handleContentMessage(message)
      .then(sendResponse)
      .catch((error: unknown) => {
        const msg =
          error instanceof Error ? error.message : "Content script error";
        sendResponse({ ok: false, error: msg });
      });
    return true;
  }
);
