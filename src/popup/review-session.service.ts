import type {
  ClassifiedField,
  DetectedField,
  FieldMatch,
  FillResult,
} from "../shared/types";

const REVIEW_SESSION_KEY = "fillom_review_session";
export const SESSION_TTL_MS = 15 * 60 * 1000;

/**
 * Serializable snapshot of the active Review & Fill session.
 */
export interface ReviewSessionState {
  url: string;
  pageTitle: string;
  fields: DetectedField[];
  classifications: ClassifiedField[];
  matches: FieldMatch[];
  autoFillResult?: FillResult | null;
  updatedAt: string;
}

/**
 * Persists and hydrates the active Review session in chrome.storage.local
 * with automatic expiration (15 min TTL) when abandoned.
 */
export const reviewSessionService = {
  /**
   * Loads the last saved review session if it has not expired.
   * Clears and returns null if older than SESSION_TTL_MS.
   */
  async load(): Promise<ReviewSessionState | null> {
    let session: ReviewSessionState | null = null;

    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      const res = await chrome.storage.local.get(REVIEW_SESSION_KEY);
      session = (res[REVIEW_SESSION_KEY] as ReviewSessionState) ?? null;
    } else {
      const raw = globalThis.localStorage?.getItem(REVIEW_SESSION_KEY);
      if (raw) {
        try {
          session = JSON.parse(raw) as ReviewSessionState;
        } catch {
          session = null;
        }
      }
    }

    if (!session) return null;

    const ageMs = Date.now() - Date.parse(session.updatedAt);
    const isExpired = Number.isNaN(ageMs) || ageMs > SESSION_TTL_MS;

    if (isExpired) {
      await this.clear();
      return null;
    }

    return session;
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
