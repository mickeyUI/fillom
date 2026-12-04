import { describe, expect, it } from "vitest";
import { buildCVReview, extractCVWithReview } from "../src/ai/cv-extractor";
import { ExtractedCVSchema } from "../src/ai/schemas";
import type { AIProvider } from "../src/ai/provider";
import type { UserProfile } from "../src/shared/types";

describe("Phase 3: CV Extraction & Duplicate Detection", () => {
  const existingProfile: UserProfile = {
    id: "default-profile",
    personal: {
      fullName: "Grace Hopper",
      email: "grace@navy.mil",
      phone: "555-0100",
      country: "USA",
    },
    education: [
      {
        id: "edu_existing",
        institution: "Yale University",
        degree: "PhD",
        field: "Mathematics",
      },
    ],
    skills: [{ id: "sk_1", name: "COBOL", category: "programming" }],
    experience: [
      {
        id: "exp_existing",
        organization: "US Navy",
        position: "Rear Admiral",
        description: "Led compiler development.",
      },
    ],
    projects: [],
    certifications: [],
    documents: [],
  };

  it("detects duplicate education, skills, and experience without overwriting", async () => {
    const mockProvider: AIProvider = {
      async extractCV() {
        return {
          id: "preview",
          personal: {
            fullName: "",
            email: "grace.hopper@example.com",
            phone: "",
            country: "USA",
          },
          education: [
            {
              id: "edu_new_1",
              institution: "Yale University",
              degree: "PhD",
              field: "Mathematics",
            },
            {
              id: "edu_new_2",
              institution: "Vassar College",
              degree: "BA",
              field: "Mathematics",
            },
          ],
          skills: [
            { id: "sk_dup", name: "cobol", category: "programming" },
            { id: "sk_new", name: "Compilers", category: "technical" },
          ],
          experience: [
            {
              id: "exp_dup",
              organization: "US Navy",
              position: "Rear Admiral",
              description: "Same role",
            },
          ],
          projects: [],
          certifications: [],
          documents: [],
        };
      },
      async classifyFields() {
        return [];
      },
      async generateAnswer() {
        return "";
      },
    };

    const review = await extractCVWithReview(
      "Grace Hopper resume text...",
      existingProfile,
      mockProvider
    );

    expect(review.validationWarnings).toContain(
      "Full name could not be extracted from the CV."
    );
    expect(review.duplicateEducationIds.has("edu_new_1")).toBe(true);
    expect(review.duplicateEducationIds.has("edu_new_2")).toBe(false);
    expect(review.duplicateSkillIds.has("sk_dup")).toBe(true);
    expect(review.duplicateSkillIds.has("sk_new")).toBe(false);
    expect(review.duplicateExperienceIds.has("exp_dup")).toBe(true);
  });

  it("rejects empty document text before calling AI", async () => {
    const unusedProvider: AIProvider = {
      async extractCV() {
        throw new Error("Should not be called");
      },
      async classifyFields() {
        return [];
      },
      async generateAnswer() {
        return "";
      },
    };
    await expect(
      extractCVWithReview("   ", existingProfile, unusedProvider)
    ).rejects.toThrow("no readable text");
    expect(buildCVReview(existingProfile, existingProfile).duplicateSkillIds.size).toBe(1);
  });

  it("normalizes null values emitted by JSON-mode LLMs in ExtractedCVSchema", () => {
    const parsed = ExtractedCVSchema.parse({
      personal: {
        fullName: "Ada Lovelace",
        email: "ada@example.com",
        phone: null,
        country: "UK",
        dateOfBirth: null,
        linkedin: null,
      },
      education: [
        {
          institution: "University of London",
          degree: "BSc",
          field: null,
          gpa: null,
        },
      ],
      skills: [{ name: "TypeScript", category: "unknown_cat" }],
      experience: [
        {
          organization: "Lab",
          position: "Engineer",
          description: "Built tools",
          endDate: null,
        },
      ],
      projects: [
        {
          name: "Fillom",
          description: "Autofill",
          technologies: null,
          url: null,
        },
      ],
      certifications: null,
    });

    expect(parsed.personal.phone).toBe("");
    expect(parsed.personal.dateOfBirth).toBeUndefined();
    expect(parsed.education[0].field).toBe("");
    expect(parsed.education[0].gpa).toBeUndefined();
    expect(parsed.skills[0].category).toBe("technical");
    expect(parsed.experience[0].endDate).toBeUndefined();
    expect(parsed.projects[0].url).toBeUndefined();
    expect(parsed.projects[0].technologies).toEqual([]);
    expect(parsed.certifications).toEqual([]);
  });
});
