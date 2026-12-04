import type {
  AnswerLength,
  ClassifiedField,
  DetectedField,
  ExtensionSettings,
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
    options?: {
      length?: AnswerLength;
      context?: string;
      inputType?: string;
      maxLength?: number;
    }
  ): Promise<string>;
}

/**
 * Reads the Groq API key injected at build time from `.env` (`GROQ_API_KEY`).
 */
export function getGroqApiKey(): string {
  return (import.meta.env.GROQ_API_KEY ?? "").trim();
}

/**
 * Verifies that the user has granted AI consent and that `GROQ_API_KEY` is present
 * before transmitting any profile or document text to Groq.
 */
export async function requireAIConfig(): Promise<{
  settings: ExtensionSettings;
  apiKey: string;
}> {
  const settings = await settingsService.getSettings();
  if (!settings.aiConsentGranted) {
    throw new Error(
      "AI consent is required before sending data to Groq. Enable AI consent in Settings."
    );
  }
  const apiKey = getGroqApiKey();
  if (!apiKey) {
    throw new Error(
      "GROQ_API_KEY is missing. Add GROQ_API_KEY to your .env file and rebuild the extension."
    );
  }
  return { settings, apiKey };
}
