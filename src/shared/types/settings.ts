/**
 * Preferred length for AI-generated open-ended application answers.
 */
export type AnswerLength = "short" | "medium" | "long";

/**
 * OpenAI-compatible AI provider configuration stored in chrome.storage.local.
 */
export interface AIProviderConfig {
  baseUrl: string;
  apiKey: string;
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
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    model: "gpt-4o-mini",
  },
  defaultAnswerLength: "medium",
  activeProfileId: "default-profile",
};
