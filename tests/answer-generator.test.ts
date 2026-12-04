import { describe, expect, it, vi } from "vitest";
import { generateApplicationAnswer } from "../src/ai/answer-generator";
import type { AIProvider } from "../src/ai/provider";
import type { UserProfile } from "../src/shared/types";

describe("Phase 9: AI Answer Generator", () => {
  const profile: UserProfile = {
    id: "default-profile",
    personal: {
      fullName: "Ada Lovelace",
      email: "ada@example.com",
      phone: "555-0199",
      country: "UK",
    },
    education: [],
    skills: [{ id: "s1", name: "Mathematics", category: "technical" }],
    experience: [],
    projects: [],
    certifications: [],
    documents: [],
  };

  it("rejects empty questions and forwards length & context to AIProvider", async () => {
    const generateSpy = vi.fn().mockResolvedValue("Factual grounded answer.");
    const mockProvider: AIProvider = {
      async extractCV() {
        return profile;
      },
      async classifyFields() {
        return [];
      },
      generateAnswer: generateSpy,
    };

    await expect(
      generateApplicationAnswer({
        question: "   ",
        profile,
        provider: mockProvider,
      })
    ).rejects.toThrow("Question text cannot be empty");

    const answer = await generateApplicationAnswer({
      question: "Why are you interested in this role?",
      profile,
      length: "short",
      context: "Senior Engineer",
      provider: mockProvider,
    });

    expect(answer).toBe("Factual grounded answer.");
    expect(generateSpy).toHaveBeenCalledWith(
      "Why are you interested in this role?",
      profile,
      {
        length: "short",
        context: "Senior Engineer",
        inputType: undefined,
        maxLength: undefined,
      }
    );

    await generateApplicationAnswer({
      question: "What is your minimum salary?",
      profile,
      inputType: "number",
      maxLength: 10,
      provider: mockProvider,
    });

    expect(generateSpy).toHaveBeenLastCalledWith(
      "What is your minimum salary?",
      profile,
      {
        length: "medium",
        context: undefined,
        inputType: "number",
        maxLength: 10,
      }
    );
  });
});
