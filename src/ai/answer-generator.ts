import { openAIProvider } from "./openai-provider";
import type { AIProvider } from "./provider";
import type { AnswerLength, UserProfile } from "../shared/types";

export interface GenerateAnswerParams {
  question: string;
  profile: UserProfile;
  length?: AnswerLength;
  context?: string;
  provider?: AIProvider;
}

/**
 * Generates a factual answer for an open-ended application question
 * grounded strictly in the user's verified profile data.
 */
export async function generateApplicationAnswer({
  question,
  profile,
  length = "medium",
  context,
  provider = openAIProvider,
}: GenerateAnswerParams): Promise<string> {
  const trimmed = question.trim();
  if (!trimmed) {
    throw new Error("Question text cannot be empty.");
  }
  return provider.generateAnswer(trimmed, profile, { length, context });
}
