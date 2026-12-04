import { DEFAULT_SETTINGS, type ExtensionSettings } from "../shared/types";

const SETTINGS_KEY = "fillom_settings";
const DEPRECATED_MODELS = new Set(["llama-3.3-70b-versatile", "gpt-4o-mini"]);

/**
 * Replaces deprecated or legacy model IDs with the current default Groq model.
 */
function normalizeModelId(model?: string): string {
  if (!model || DEPRECATED_MODELS.has(model)) {
    return DEFAULT_SETTINGS.aiConfig.model;
  }
  return model;
}

/**
 * Service for reading and persisting extension settings in chrome.storage.local
 * with an in-memory/localStorage fallback for unit tests.
 */
export const settingsService = {
  /**
   * Loads extension settings merged with defaults.
   */
  async getSettings(): Promise<ExtensionSettings> {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      const result = await chrome.storage.local.get(SETTINGS_KEY);
      const saved = result[SETTINGS_KEY] as Partial<ExtensionSettings> | undefined;
      return {
        ...DEFAULT_SETTINGS,
        ...saved,
        aiConfig: {
          ...DEFAULT_SETTINGS.aiConfig,
          ...(saved?.aiConfig ?? {}),
          model: normalizeModelId(saved?.aiConfig?.model),
        },
      };
    }

    const raw = globalThis.localStorage?.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    try {
      const parsed = JSON.parse(raw) as Partial<ExtensionSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        aiConfig: {
          ...DEFAULT_SETTINGS.aiConfig,
          ...(parsed.aiConfig ?? {}),
          model: normalizeModelId(parsed.aiConfig?.model),
        },
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  },

  /**
   * Saves updated extension settings to chrome.storage.local.
   */
  async saveSettings(settings: ExtensionSettings): Promise<void> {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
      return;
    }
    globalThis.localStorage?.setItem(SETTINGS_KEY, JSON.stringify(settings));
  },

  /**
   * Clears stored extension settings.
   */
  async clearSettings(): Promise<void> {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      await chrome.storage.local.remove(SETTINGS_KEY);
      return;
    }
    globalThis.localStorage?.removeItem(SETTINGS_KEY);
  },
};
