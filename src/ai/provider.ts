import type {
  AnswerLength,
  ClassifiedField,
  DetectedField,
  UserProfile,
} from "../shared/types";
import { settingsService } from "../settings/settings.service";

/**
 * Abstraction for AI capabilities (CV extraction, field classification, answer generation).
 */
export interface AIProvider {
  extractCV(text: string): Promise<UserProfile>;
  classifyFields(fields: DetectedField[]): Promise<ClassifiedField[]>;
  generateAnswer(
    question: string,
    profile: UserProfile,
    options?: { length?: AnswerLength; context?: string }
  ): Promise<string>;
}

/**
 * Verifies that the user has granted AI consent and configured an API key
 * before transmitting any profile or document text externally.
 */
export async function requireAIConfig() {
  const settings = await settingsService.getSettings();
  if (!settings.aiConsentGranted) {
    throw new Error(
      "AI consent is required before sending data to an AI provider. Enable AI consent in Settings."
    );
  }
  if (!settings.aiConfig.apiKey.trim()) {
    throw new Error(
      "No AI API key configured. Please enter your API key in Settings."
    );
  }
  return settings;
}
