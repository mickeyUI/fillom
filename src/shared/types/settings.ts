/**
 * Preferred length for AI-generated open-ended application answers.
 */
export type AnswerLength = "short" | "medium" | "long";

/**
 * Groq AI provider configuration stored in chrome.storage.local (no BYOK key).
 */
export interface AIProviderConfig {
  model: string;
}

/**
 * User preferences and consent flags for Fillom.
 */
export interface ExtensionSettings {
  aiConsentGranted: boolean;
  aiConfig: AIProviderConfig;
  defaultAnswerLength: AnswerLength;
  activeProfileId: string;
}

/**
 * Default settings used on first install before user configuration.
 */
export const DEFAULT_SETTINGS: ExtensionSettings = {
  aiConsentGranted: false,
  aiConfig: {
    model: "openai/gpt-oss-120b",
  },
  defaultAnswerLength: "medium",
  activeProfileId: "default-profile",
};
