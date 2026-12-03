import type {
  ClassifiedField,
  DetectedField,
  FieldMatch,
} from "../shared/types";

const REVIEW_SESSION_KEY = "fillom_review_session";

/**
 * Serializable snapshot of the active Review & Fill session.
 */
export interface ReviewSessionState {
  url: string;
  pageTitle: string;
  fields: DetectedField[];
  classifications: ClassifiedField[];
  matches: FieldMatch[];
  updatedAt: string;
}

/**
 * Persists and hydrates the active Review session in chrome.storage.local
 * so closing the popup mid-review preserves detected fields, edits, and approvals.
 */
export const reviewSessionService = {
  /**
   * Loads the last saved review session if one exists.
   */
  async load(): Promise<ReviewSessionState | null> {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      const res = await chrome.storage.local.get(REVIEW_SESSION_KEY);
      return (res[REVIEW_SESSION_KEY] as ReviewSessionState) ?? null;
    }
    const raw = globalThis.localStorage?.getItem(REVIEW_SESSION_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as ReviewSessionState;
    } catch {
      return null;
    }
  },

  /**
   * Saves the current review session to chrome.storage.local.
   */
  async save(state: Omit<ReviewSessionState, "updatedAt">): Promise<void> {
    const payload: ReviewSessionState = {
      ...state,
      updatedAt: new Date().toISOString(),
    };
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      await chrome.storage.local.set({ [REVIEW_SESSION_KEY]: payload });
      return;
    }
    globalThis.localStorage?.setItem(
      REVIEW_SESSION_KEY,
      JSON.stringify(payload)
    );
  },

  /**
   * Clears the persisted review session.
   */
  async clear(): Promise<void> {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      await chrome.storage.local.remove(REVIEW_SESSION_KEY);
      return;
    }
    globalThis.localStorage?.removeItem(REVIEW_SESSION_KEY);
  },
};
