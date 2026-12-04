import { groqProvider } from "./groq-provider";
import type { AIProvider } from "./provider";
import type { AnswerLength, UserProfile } from "../shared/types";

export interface GenerateAnswerParams {
  question: string;
  profile: UserProfile;
  length?: AnswerLength;
  context?: string;
  inputType?: string;
  maxLength?: number;
  provider?: AIProvider;
}

/**
 * Generates a factual answer for an open-ended application question
 * grounded strictly in the user's verified profile data and target input type.
 */
export async function generateApplicationAnswer({
  question,
  profile,
  length = "medium",
  context,
  inputType,
  maxLength,
  provider = groqProvider,
}: GenerateAnswerParams): Promise<string> {
  const trimmed = question.trim();
  if (!trimmed) {
    throw new Error("Question text cannot be empty.");
  }
  return provider.generateAnswer(trimmed, profile, {
    length,
    context,
    inputType,
    maxLength,
  });
}
