import type {
  ExtensionMessage,
  ExtensionResponse,
} from "../shared/messaging/messages";
import type { DetectedField, FillResult } from "../shared/types/form";

const WORKFLOW_STATE_KEY = "fillom_workflow_state";

interface PersistedWorkflowState {
  lastAnalyzedUrl?: string;
  lastAnalyzedTitle?: string;
  detectedFields?: DetectedField[];
  lastFillResult?: FillResult;
  updatedAt: string;
}

/**
 * Persists transient analysis/fill workflow state to chrome.storage.local
 * so it survives MV3 service worker suspension.
 */
async function saveWorkflowState(
  partial: Partial<PersistedWorkflowState>
): Promise<void> {
  const existing = await chrome.storage.local.get(WORKFLOW_STATE_KEY);
  const current = (existing[WORKFLOW_STATE_KEY] as PersistedWorkflowState) ?? {
    updatedAt: new Date().toISOString(),
  };
  await chrome.storage.local.set({
    [WORKFLOW_STATE_KEY]: {
      ...current,
      ...partial,
      updatedAt: new Date().toISOString(),
    },
  });
}

/**
 * Resolves the currently active tab in the last focused browser window.
 */
async function getActiveTab(): Promise<chrome.tabs.Tab> {
  const [tab] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true,
  });
  if (!tab?.id) {
    throw new Error("No active browser tab found.");
  }
  return tab;
}

/**
 * Ensures the Fillom content script is active on the target tab,
 * injecting content.js programmatically if the tab predates extension install/reload.
 */
async function ensureContentScript(tabId: number): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, { type: "PING" });
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"],
    });
  }
}

/**
 * Routes messages from the popup/tab UI to the active tab's content script
 * and persists workflow results across service worker restarts.
 */
async function handleMessage(
  message: ExtensionMessage
): Promise<ExtensionResponse<unknown>> {
  if (message.type === "PING") {
    return { ok: true, data: "pong" };
  }

  if (message.type === "ANALYSE_PAGE") {
    const tab = await getActiveTab();
    if (!tab.id || !tab.url || tab.url.startsWith("chrome://")) {
      return {
        ok: false,
        error: "Cannot analyse internal browser pages.",
      };
    }

    await ensureContentScript(tab.id);
    const response = (await chrome.tabs.sendMessage(
      tab.id,
      message
    )) as ExtensionResponse<{
      fields: DetectedField[];
      url: string;
      pageTitle: string;
    }>;

    if (response?.ok) {
      await saveWorkflowState({
        lastAnalyzedUrl: response.data.url,
        lastAnalyzedTitle: response.data.pageTitle,
        detectedFields: response.data.fields,
      });
    }
    return response;
  }

  if (message.type === "FILL_FIELDS") {
    const tab = await getActiveTab();
    if (!tab.id) {
      return { ok: false, error: "No active browser tab found." };
    }

    await ensureContentScript(tab.id);
    const response = (await chrome.tabs.sendMessage(
      tab.id,
      message
    )) as ExtensionResponse<FillResult>;

    if (response?.ok) {
      await saveWorkflowState({
        lastFillResult: response.data,
      });
    }
    return response;
  }

  if (message.type === "HIGHLIGHT_FIELD") {
    const tab = await getActiveTab();
    if (!tab.id || !tab.url || tab.url.startsWith("chrome://")) {
      return { ok: true, data: null };
    }
    await ensureContentScript(tab.id);
    return (await chrome.tabs.sendMessage(
      tab.id,
      message
    )) as ExtensionResponse<unknown>;
  }

  return { ok: false, error: `Unsupported message type: ${message.type}` };
}

chrome.runtime.onInstalled.addListener(() => {
  // Initialize default workflow state container on install
  void saveWorkflowState({});
});

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: ExtensionResponse<unknown>) => void
  ) => {
    handleMessage(message)
      .then(sendResponse)
      .catch((error: unknown) => {
        const msg =
          error instanceof Error ? error.message : "Unknown service worker error";
        sendResponse({ ok: false, error: msg });
      });
    return true;
  }
);
